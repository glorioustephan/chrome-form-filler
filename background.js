// Background script to handle extension badge and persistent state
chrome.runtime.onMessage.addListener(async (request, sender, sendResponse) => {
  if (request.action === 'updateBadge') {
    // Update the extension badge text
    chrome.action.setBadgeText({
      text: request.text,
      tabId: sender.tab.id
    });
    
    // Set badge background color
    if (request.text === 'REC') {
      chrome.action.setBadgeBackgroundColor({
        color: '#ef4444', // Red for recording
        tabId: sender.tab.id
      });
    } else {
      chrome.action.setBadgeBackgroundColor({
        color: '#6b7280', // Gray for default
        tabId: sender.tab.id
      });
    }
    
    sendResponse({ success: true });
  } else if (request.action === 'autoSaveForm') {
    // Auto-save form data when form is submitted
    try {
      const result = await chrome.storage.local.get(['savedForms']);
      const savedForms = result.savedForms || {};
      
      const formId = Date.now().toString();
      savedForms[formId] = {
        id: formId,
        name: request.name,
        data: request.data,
        url: request.url,
        createdAt: new Date().toISOString(),
        fieldCount: request.data.length,
        autoSaved: true // Mark as auto-saved
      };

      await chrome.storage.local.set({ savedForms });
      sendResponse({ success: true, formId });
    } catch (error) {
      console.error('Error auto-saving form data:', error);
      sendResponse({ success: false, error: error.message });
    }
  }
  
  return true; // Keep message channel open for async response
});

// Clear badge when tab is closed or navigated
chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.action.setBadgeText({ text: '', tabId: tabId });
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'loading') {
    chrome.action.setBadgeText({ text: '', tabId: tabId });
  }
});
