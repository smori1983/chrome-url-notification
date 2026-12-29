const { describe, it, beforeEach, afterEach } = require('mocha');
const assert = require('assert');
const { JSDOM } = require('jsdom');
const jquery = require('jquery');
const file = require('../../test_lib/file');
const form = require('../../src/js/app-options/options.pattern-form');

describe('app.options.pattern.preview', () => {
  let dom;
  let $;
  let originalChrome;

  beforeEach(() => {
    dom = new JSDOM(file.read('src/html/options.html'));
    $ = jquery(dom.window);
    $.fn.modal = $.fn.colorpicker = function () {
      return this;
    };
    originalChrome = global.chrome;
    global.chrome = {i18n: {getMessage: String}};
  });

  afterEach(() => {
    if (typeof originalChrome === 'undefined') {
      delete global.chrome;
    } else {
      global.chrome = originalChrome;
    }
    dom.window.close();
  });

  it('previews unsaved text and color without interpreting markup, then clears it', () => {
    form.show($, 'add', form.defaultValues(), assert.fail);
    const preview = $('#js_pattern_preview');
    const area = preview.find('.preview-area');
    assert.strictEqual(preview.prop('hidden'), true);

    $('#js_input_msg').val('  <b>Example</b>  ').trigger('input');
    $('#js_input_background_color').val('#123456').trigger('input');
    assert.strictEqual(preview.prop('hidden'), false);
    assert.strictEqual(area.children().text(), '<b>Example</b>');
    assert.strictEqual(preview.find('b').length, 0);
    assert.strictEqual(area.children().css('background-color'), 'rgb(18, 52, 86)');

    $('#js_input_msg').val('   ').trigger('input');
    assert.strictEqual(preview.prop('hidden'), true);
    assert.strictEqual(area.children().length, 0);
    $('#js_input_msg').val('Staging').trigger('input');
    $('#js_input_background_color').val('#abc');
    $('#js_colorpicker').trigger('colorpickerUpdate');
    assert.strictEqual(area.children().css('background-color'), 'rgb(0, 0, 0)');
    $('#js_form_pattern_clear').trigger('click');
    assert.strictEqual(preview.prop('hidden'), true);
    assert.strictEqual(area.children().length, 0);
  });

  it('uses the initial item and switches between corner and bar styles inside the form', () => {
    const item = Object.assign(form.defaultValues(), {
      msg: 'Staging',
      displayPosition: 'bottom_right',
      backgroundColor: 'ff0000',
    });
    form.show($, 'edit', item, assert.fail);
    const preview = $('#js_pattern_preview');
    const corner = preview.find('.preview-area').children();
    assert.strictEqual(corner.text(), 'Staging');
    assert.strictEqual(corner.css('position'), 'absolute');
    assert.strictEqual(corner.css('background-color'), 'rgb(255, 0, 0)');
    assert.strictEqual(corner[0].style.bottom, '10px');
    assert.strictEqual(corner[0].style.right, '10px');

    $('input[value="top"]').prop('checked', true).trigger('change');
    const bar = preview.find('.preview-area').children();
    assert.strictEqual(bar.length, 1);
    assert.strictEqual(bar[0].style.top, '0px');
    assert.strictEqual(bar[0].style.width, '100%');
    assert.strictEqual(bar[0].style.bottom, '');
    assert.strictEqual(item.displayPosition, 'bottom_right');
  });
});
