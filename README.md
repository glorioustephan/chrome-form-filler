# Chrome Form Filler Extension

A Chrome extension that allows you to record form interactions and automatically fill forms with saved data.

## Features

- **Record Form Data**: Click the record button, fill out a form, then stop recording to save the form data
- **Save Multiple Forms**: Store multiple form configurations with custom names
- **Auto-Fill Forms**: One-click form filling using saved data
- **Smart Selectors**: Uses reliable CSS selectors to find form elements
- **Clean UI**: Modern, rounded design inspired by Tailwind CSS
- **Edit & Delete**: Manage your saved form data with edit and delete options

## Installation

1. Clone or download this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked" and select the extension directory
5. The Form Filler icon should appear in your Chrome toolbar

## Usage

### Recording Form Data

1. Navigate to a webpage with a form
2. Click the Form Filler extension icon
3. Click the "Record" button
4. Fill out the form on the webpage
5. Click "Stop" when finished
6. Enter a name for your saved form data

### Filling Forms

1. Navigate to a webpage with a form
2. Click the Form Filler extension icon
3. Find your saved form in the list
4. Click "Fill Form" to automatically populate the form fields

### Managing Saved Forms

- **Edit Name**: Click the edit icon next to any saved form to rename it
- **Delete**: Click the delete icon to remove a saved form
- **View Details**: Each saved form shows the number of fields, domain, and creation date

## Technical Details

### Files Structure

- `manifest.json` - Extension configuration
- `popup.html` - Extension popup interface
- `popup.css` - Styling for the popup
- `popup.js` - Popup logic and UI interactions
- `content.js` - Content script for form recording and filling

### How It Works

1. **Recording**: The content script monitors form interactions and captures element selectors and values
2. **Storage**: Form data is stored locally using Chrome's storage API
3. **Filling**: Saved selectors are used to find and populate form elements
4. **Smart Selectors**: The extension generates reliable CSS selectors using ID, name, class, or structural selectors

### Supported Form Elements

- Text inputs (`input[type="text"]`, `input[type="email"]`, etc.)
- Textareas
- Select dropdowns (single and multiple)
- Checkboxes
- Radio buttons
- Password fields (values are recorded but not displayed in the UI for security)

## Privacy & Security

- All data is stored locally in your browser
- No data is sent to external servers
- Password fields are supported but handle with care
- You can delete any saved form data at any time

## Development

To modify or extend the extension:

1. Make your changes to the source files
2. Go to `chrome://extensions/`
3. Click the refresh icon on the Form Filler extension
4. Test your changes

## Troubleshooting

**Forms not filling correctly?**

- Some websites use dynamic forms that change after page load
- Try recording the form data again on the specific page
- Check the browser console for any error messages

**Extension not working?**

- Make sure you've enabled the extension in Chrome
- Check that you have the necessary permissions
- Try refreshing the page and extension

## License

This project is open source and available under the MIT License.
