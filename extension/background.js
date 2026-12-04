chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'stage') {
    chrome.storage.local.set({ staged: request.payload }, () => {
      console.log('Staged code successfully:', request.payload);
      sendResponse({ status: 'success' });
    });
    return true; // Keep message channel open for async response
  }
  
  if (request.action === 'getStaged') {
    chrome.storage.local.get('staged', (result) => {
      sendResponse({ staged: result.staged });
    });
    return true; // Keep message channel open for async response
  }
});
