import browser from 'webextension-polyfill';

export default defineBackground(() => {
  browser.action.onClicked.addListener(async () => {
    const url = browser.runtime.getURL('/newspaper.html');
    await browser.tabs.create({ url });
  });
});
