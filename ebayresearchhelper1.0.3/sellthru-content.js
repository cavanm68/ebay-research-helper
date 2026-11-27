

// Listen for extension check from website
window.addEventListener('message', (event) => {
  if (event.source !== window) return;
  
  if (event.data.type === 'SELLTHRU_EXTENSION_CHECK') {
    window.postMessage({ type: 'SELLTHRU_EXTENSION_PRESENT' }, '*');
  }
});


// Listen for frontend requests
window.addEventListener('message', async (event) => {
  if (event.source !== window) return;
  
  if (event.data.type === 'SELLTHRU_FETCH_TERAPEAK') {
    try {
      const { keywords, categoryId } = event.data;

      // Forward to background script
      const response = await chrome.runtime.sendMessage({
        type: 'FETCH_TERAPEAK',
        keywords,
        categoryId
      });

      if (response.error) {
        window.postMessage({ 
          type: 'SELLTHRU_TERAPEAK_ERROR', 
          keywords,
          error: response.error 
        }, '*');
      } else {
        window.postMessage({ 
          type: 'SELLTHRU_TERAPEAK_DATA', 
          keywords,
          payload: response.data 
        }, '*');
      }
    } catch (error) {
      window.postMessage({ 
        type: 'SELLTHRU_TERAPEAK_ERROR', 
        keywords: event.data.keywords,
        error: error.message 
      }, '*');
    }
  }
});