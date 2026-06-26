const form = document.getElementById('chat-form');
const input = document.getElementById('user-input');
const chatBox = document.getElementById('chat-box');
const submitBtn = form.querySelector('button[type="submit"]');

// Store the conversation history to maintain context
let conversation = [];

// Initialize markdown-it with safety options
const md = window.markdownit ? window.markdownit({
  html: false, // Disables HTML tags in source for XSS prevention
  linkify: true, // Auto-convert URL-like text to links
  typographer: true
}) : null;

// Helper function to append messages with float clearing wrapper
function appendMessage(sender, text) {
  const wrapper = document.createElement('div');
  wrapper.style.clear = 'both';
  wrapper.style.display = 'flow-root';
  wrapper.style.margin = '4px 0';

  const msg = document.createElement('div');
  msg.classList.add('message', sender);
  msg.textContent = text;

  wrapper.appendChild(msg);
  chatBox.appendChild(wrapper);
  
  // Auto-scroll to the bottom of the chat box
  chatBox.scrollTop = chatBox.scrollHeight;

  return msg;
}

// Helper function to append a typing indicator bubble
function appendTypingIndicator() {
  const wrapper = document.createElement('div');
  wrapper.style.clear = 'both';
  wrapper.style.display = 'flow-root';
  wrapper.style.margin = '4px 0';

  const msg = document.createElement('div');
  msg.classList.add('message', 'bot', 'typing-indicator');

  // Create three blinking dots
  for (let i = 0; i < 3; i++) {
    const dot = document.createElement('span');
    msg.appendChild(dot);
  }

  wrapper.appendChild(msg);
  chatBox.appendChild(wrapper);
  chatBox.scrollTop = chatBox.scrollHeight;

  return msg;
}

// Helper function to add a "Copy Code" button to all code blocks inside a container
function addCopyButtons(container) {
  const preElements = container.querySelectorAll('pre');
  preElements.forEach((pre) => {
    // Avoid adding multiple buttons to the same pre element
    if (pre.querySelector('.copy-code-btn')) return;

    const button = document.createElement('button');
    button.classList.add('copy-code-btn');
    button.textContent = 'Copy';
    button.type = 'button';

    button.addEventListener('click', async () => {
      const codeElement = pre.querySelector('code');
      const textToCopy = codeElement ? codeElement.textContent : pre.textContent;

      try {
        await navigator.clipboard.writeText(textToCopy);
        button.textContent = 'Copied!';
        button.style.backgroundColor = '#198754'; // Green success feedback
        
        setTimeout(() => {
          button.textContent = 'Copy';
          button.style.backgroundColor = ''; // Reset background
        }, 2000);
      } catch (err) {
        console.error('Failed to copy code block:', err);
        button.textContent = 'Error';
      }
    });

    pre.appendChild(button);
  });
}

// Typing animation function that types out the markdown-rendered response
function typeMessage(element, text) {
  return new Promise((resolve) => {
    let currentText = '';
    let index = 0;
    const speed = 10; // Typing speed in milliseconds per character

    function typeNextChar() {
      if (index < text.length) {
        currentText += text[index++];
        
        if (md) {
          element.innerHTML = md.render(currentText);
        } else {
          element.textContent = currentText;
        }
        
        chatBox.scrollTop = chatBox.scrollHeight;
        setTimeout(typeNextChar, speed);
      } else {
        // Final render pass to ensure correct HTML output and append copy buttons
        if (md) {
          element.innerHTML = md.render(text);
        } else {
          element.textContent = text;
        }
        addCopyButtons(element);
        chatBox.scrollTop = chatBox.scrollHeight;
        resolve();
      }
    }

    typeNextChar();
  });
}

form.addEventListener('submit', async function (e) {
  e.preventDefault();

  const userMessage = input.value.trim();
  if (!userMessage) return;

  // 1. Add user's message to chat box and history
  appendMessage('user', userMessage);
  conversation.push({ role: 'user', text: userMessage });

  // Clear the input field
  input.value = '';

  // 2. Show temporary typing indicator
  const botBubble = appendTypingIndicator();

  // Disable form inputs to prevent duplicate requests
  input.disabled = true;
  if (submitBtn) submitBtn.disabled = true;

  try {
    // 3. Send message payload to /api/chat
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ conversation })
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    // Remove typing indicator visual styles and clear the bubble
    botBubble.innerHTML = '';
    botBubble.classList.remove('typing-indicator');

    if (data && data.result) {
      // 4. Run typing effect for Gemini's response
      await typeMessage(botBubble, data.result);
      
      // Save AI's response in conversation history
      conversation.push({ role: 'model', text: data.result });
    } else {
      throw new Error('No result received from server');
    }
  } catch (error) {
    console.error('Chat error:', error);
    
    // Clear typing indicator and show error message
    botBubble.innerHTML = '';
    botBubble.classList.remove('typing-indicator');
    botBubble.textContent = 'Failed to get response from server.';
    botBubble.style.backgroundColor = '#f8d7da';
    botBubble.style.color = '#842029';
    
    // Clean up last user message to avoid duplicate consecutive turns
    conversation.pop();
  } finally {
    // Re-enable form inputs
    input.disabled = false;
    if (submitBtn) submitBtn.disabled = false;
    input.focus();
    chatBox.scrollTop = chatBox.scrollHeight;
  }
});
