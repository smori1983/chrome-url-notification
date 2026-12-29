const Joi = require('joi');
const Config = require('../notification/config');
const Storage = require('../notification/storage');
const i18n = require('../app/i18n');
const uiFactory = require('../app-content/content.ui');
const formFactory = require('./options.util.form');
const modalFactory = require('./options.util.modal');

const config = new Config();
const storage = new Storage();

/**
 * @returns {PatternItem}
 */
const defaultValues = () => {
  return {
    url: '',
    msg: '',
    backgroundColor: config.defaultBackgroundColor(),
    displayPosition: config.defaultDisplayPosition(),
    status: config.defaultStatus(),
  };
};

/**
 * @param {jQuery} $
 * @param {PatternItem} item
 */
const bindValues = ($, item) => {
  $('#js_input_url').val(item.url);
  $('#js_input_msg').val(item.msg);
  $('#js_input_background_color').val('#' + item.backgroundColor.toUpperCase());
  $('#js_colorpicker')
    .colorpicker({
      color: '#' + item.backgroundColor.toUpperCase(),
      format: 'hex',
    })
    .colorpicker('setValue', '#' + item.backgroundColor.toUpperCase());
  $('input[name=display_position]').val([item.displayPosition]);
  $('#js_input_status').prop('checked', item.status === 1);
  updatePreview($);
};

/**
 * @param {jQuery} $
 * @returns {PatternItem}
 */
const getRawValues = ($) => {
  return {
    url: $('#js_input_url').val(),
    msg: $('#js_input_msg').val(),
    background_color: $('#js_input_background_color').val().replace(/^#/, '').toLowerCase(),
    display_position: $('input[name=display_position]:checked').val(),
    status: $('#js_input_status').val(),
  };
};

/**
 * @param {jQuery} $
 * @returns {PatternItem}
 */
const getValues = ($) => {
  return {
    url: $('#js_input_url').val().trim(),
    msg: $('#js_input_msg').val().trim(),
    backgroundColor: $('#js_input_background_color').val().trim().replace(/^#/, '').toLowerCase(),
    displayPosition: $('input[name=display_position]:checked').val() || config.defaultDisplayPosition(),
    status: $('#js_input_status').is(':checked') ? 1 : 0,
  };
};

/**
 * @param {jQuery} $
 */
const updatePreview = ($) => {
  const item = getValues($);
  const $preview = $('#js_pattern_preview');
  const $area = $preview.find('.preview-area').empty();
  $preview.prop('hidden', !item.msg);
  if (!item.msg) {
    return;
  }

  uiFactory.init($).createMessage({
    url: item.url,
    message: item.msg,
    backgroundColor: /^[0-9a-f]{6}$/.test(item.backgroundColor) ? item.backgroundColor : config.defaultBackgroundColor(),
    fontColor: config.defaultFontColor(),
    displayPosition: item.displayPosition,
    status: item.status,
  })
    .css({position: 'absolute', display: 'block', zIndex: 'auto'})
    .appendTo($area);
};

/**
 * @param {jQuery} $
 */
const resetValidator = ($) => {
  $('#js_form_pattern .js_input_error_message').empty();
};

/**
 * @param {jQuery} $
 */
const clear = ($) => {
  resetValidator($);
  bindValues($, defaultValues());
};

/**
 * @param {jQuery} $
 * @param {string} mode 'add' or 'edit'
 * @param {PatternItem} item
 * @param {function} callback
 */
const show = ($, mode, item, callback) => {
  formFactory.initForm($, '#js_modal_pattern_container', '#js_modal_pattern_html');

  $('#js_form_pattern_clear').on('click', (e) => {
    e.preventDefault();
    clear($);
  });

  $('#js_form_pattern').on('submit', async (e) => {
    e.preventDefault();
    await submit($, item, mode, () => {
      modal.hide();
      callback();
    });
  });

  i18n.apply($, '#js_modal_pattern_container');

  const modal = modalFactory.init($, '#js_modal_pattern', {
    'shown.bs.modal': () => {
      $('#js_input_url').trigger('focus');
    },
  });

  bindValues($, item);
  const refreshPreview = () => {
    updatePreview($);
  };
  $('#js_input_msg, #js_input_background_color').on('input', refreshPreview);
  $('input[name=display_position]').on('change', refreshPreview);
  $('#js_colorpicker').on('colorpickerUpdate', refreshPreview);
  modal.show();
};

/**
 * @param {jQuery} $
 * @param {PatternItem} item
 * @param {string} mode
 * @param {function} callback
 */
const submit = async ($, item, mode, callback) => {
  resetValidator($);

  const result = await validate($, mode, item);
  if (result.error) {
    result.error.details.forEach((item) => {
      const selector = '#js_input_' + item.path[0] + '-error';
      $(selector).text(item.message);
    });

    return;
  }

  const saveData = getValues($);

  if (mode === 'add') {
    await storage.addPattern(saveData);
  }

  if (mode === 'edit') {
    await storage.updatePattern(item.url, saveData);
  }

  callback();
};

/**
 * @param {jQuery} $
 * @param {string} mode
 * @param {PatternItem} item
 */
const validate = async ($, mode, item) => {
  const displayPositionChoices = [
    'top',
    'top_left',
    'top_right',
    'bottom',
    'bottom_left',
    'bottom_right',
  ];
  const custom = await setUpJoi();
  const schema = custom.object({
    url: custom.string().required().existingUrl(mode, item.url),
    msg: custom.string().required(),
    background_color: custom.string().required().hexColor(),
    display_position: custom.string().required().in(displayPositionChoices),
    status: custom.string().required().in(['0', '1']),
  });

  return schema.validate(getRawValues($), {
    abortEarly: false,
  });
};

/**
 * @return {Joi.Root}
 */
const setUpJoi = async () => {
  const collection = await storage.getCollection();
  const existingUrls = collection.get().map((item) => {
    return item.url;
  });

  return Joi.extend({
    type: 'string',
    base: Joi.string(),
    rules: {
      hexColor: {
        method() {
          return this.$_addRule({
            name: 'hexColor',
          });
        },
        validate(value, helpers) {
          if (/^[0-9a-f]{6}$/i.test(value) === false) {
            return helpers.error('string.hexColor');
          }
        },
      },
      in: {
        args: ['list'],
        method(list) {
          return this.$_addRule({
            name: 'in',
            args: {list},
          });
        },
        validate(value, helpers, { list }) {
          if (list.indexOf(value) < 0) {
            return helpers.error('string.in');
          }
        },
      },
      existingUrl: {
        args: ['mode', 'originalUrl'],
        method(mode, originalUrl) {
          return this.$_addRule({
            name: 'existingUrl',
            args: {mode, originalUrl},
          });
        },
        validate(value, helpers, { mode, originalUrl }) {
          if (mode === 'add') {
            if (existingUrls.indexOf(value) >= 0) {
              return helpers.error('string.existingUrl');
            }
          }

          if (mode === 'edit') {
            if (value !== originalUrl && existingUrls.indexOf(value) >= 0) {
              return helpers.error('string.existingUrl');
            }
          }
        },
      },
    },
    messages: {
      'string.empty': i18n.get('message_field_required'),

      'string.hexColor': i18n.get('message_invalid_color_index'),
      'string.in': i18n.get('message_invalid_choice'),
      'string.existingUrl': i18n.get('message_pattern_existing_url_pattern'),
    },
  });
};

module.exports.defaultValues = defaultValues;
module.exports.show = show;
