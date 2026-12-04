// OneStop Companion - Content Script

const isDashboard = window.location.hostname === 'localhost' || window.location.hostname.includes('onestop');

if (isDashboard) {
  // Listen for the custom event from the Solve dashboard page
  window.addEventListener('stageSubmission', (event) => {
    const data = event.detail;
    chrome.runtime.sendMessage({ action: 'stage', payload: data }, (response) => {
      console.log('Staging status response from background:', response);
    });
  });
  console.log('OneStop Companion: Dashboard listener initialized.');
} else {
  // Target platforms script execution (Codeforces, LeetCode, CodeChef)
  chrome.runtime.sendMessage({ action: 'getStaged' }, (response) => {
    if (response && response.staged) {
      const staged = response.staged;
      const currentUrl = window.location.href;
      
      // Verify if the current page matches the staged problem URL/index
      const isCf = currentUrl.includes('codeforces.com');
      const isLc = currentUrl.includes('leetcode.com/problems/');
      const isCc = currentUrl.includes('codechef.com/');

      if (isCf || isLc || isCc) {
        console.log('OneStop Companion: Found staged submission data for', staged.platform);
        injectStagedCode(staged);
      }
    }
  });
}

function injectStagedCode(staged) {
  const platform = staged.platform;
  const code = staged.code;

  if (platform === 'codeforces') {
    // 1. Pre-fill problem code if we are on the main submit page
    if (window.location.href.includes('/submit')) {
      setTimeout(() => {
        const problemInput = document.querySelector('input[name="submittedProblemCode"]');
        if (problemInput) {
          problemInput.value = staged.problemId.replace('-', '');
          problemInput.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }, 500);
    }

    // 2. Pre-fill plain textarea editor
    let attempts = 0;
    const interval = setInterval(() => {
      attempts++;
      const textarea = document.querySelector('textarea[name="sourceCode"]') || document.querySelector('#sourceCode');
      if (textarea) {
        textarea.value = code;
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        console.log('OneStop Companion: Successfully injected code into Codeforces textarea.');
        clearInterval(interval);
      }
      if (attempts > 20) {
        clearInterval(interval);
      }
    }, 500);
  }

  else if (platform === 'leetcode') {
    // LeetCode Monaco Editor requires page main world injection
    injectMonacoCode(code, 'LeetCode');
  }

  else if (platform === 'codechef') {
    // CodeChef Monaco or standard textarea editor
    injectMonacoCode(code, 'CodeChef');
  }
}

// Injects code directly into window.monaco inside the page main context
function injectMonacoCode(code, platformName) {
  const script = document.createElement('script');
  script.textContent = `
    (function() {
      const codeToInject = ${JSON.stringify(code)};
      
      function tryInjectMonaco() {
        // Check for Monaco editor loaded in page window
        if (window.monaco && window.monaco.editor) {
          const models = window.monaco.editor.getModels();
          if (models.length > 0) {
            models[0].setValue(codeToInject);
            console.log('OneStop Companion: Successfully injected solution into ' + ${JSON.stringify(platformName)} + ' Monaco editor!');
            return true;
          }
        }

        // Fallback for standard textareas (e.g. CodeChef fallback layout)
        const textareas = document.querySelectorAll('textarea');
        let foundTextarea = false;
        textareas.forEach(ta => {
          if (ta.placeholder && ta.placeholder.toLowerCase().includes('code') || ta.className.includes('editor')) {
            ta.value = codeToInject;
            ta.dispatchEvent(new Event('input', { bubbles: true }));
            foundTextarea = true;
          }
        });
        
        return foundTextarea;
      }

      let attempts = 0;
      const interval = setInterval(() => {
        attempts++;
        if (tryInjectMonaco() || attempts > 30) {
          clearInterval(interval);
        }
      }, 500);
    })();
  `;
  document.documentElement.appendChild(script);
  script.remove();
}
