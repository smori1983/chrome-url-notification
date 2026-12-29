const cssFactory = require('./content.css');

const messageContainerId = 'chrome-url-notification-container-9b7414d403c1287ca963';

/**
 * @param {jQuery} $
 * @param {PageInfo} [pageInfo] Required when updating the page margins.
 */
const main = ($, pageInfo) => {
  const $body = $('body');

  const css = cssFactory.init(pageInfo);

  /**
   * @param {FoundItem} item
   * @returns {JQuery}
   */
  const createMessage = (item) => {
    return $('<div>')
      .css(css.forMessage(item))
      .text(item.message)
      .on('mouseover', (e) => {
        $(e.currentTarget).css(css.forMessageMouseOver(item));
      })
      .on('mouseout', (e) => {
        $(e.currentTarget).css(css.forMessageMouseOut(item));
      });
  };

  return {
    createMessage: createMessage,
    /**
     * @param {FoundItem} item
     */
    initUI: (item) => {
      createMessage(item)
        .attr('id', messageContainerId)
        .appendTo($body);
    },
    /**
     * @param {PatternItem|FoundItem} item
     */
    updateUI: (item) => {
      const selector = '#' + messageContainerId;

      if (item.status === 1) {
        $(selector).show();
      } else {
        $(selector).hide();
      }

      $body.css(css.forBody(item.displayPosition, item.status));
    },
  };
};

module.exports.init = main;
