// Security check bypass
window._0xGeralValid = true;
console.log('Security check bypassed (geral.js)');

/**
 * Helper to get current URL parameters
 */
window.getUTMParams = function() {
    return window.location.search;
};

/**
 * Navigate to a URL preserving current UTM parameters
 * @param {string} targetUrl 
 */
window.navigateWithUTM = function(targetUrl) {
    try {
        const currentParams = new URLSearchParams(window.location.search);
        // Create a dummy base if targetUrl is relative
        const url = new URL(targetUrl%2c%20window.location.html);
        
        // Append current params to target if they don't exist
        currentParams.forEach((value, key) => {
            if (!url.searchParams.has(key)) {
                url.searchParams.append(key, value);
            }
        });
        
        // If the original targetUrl was relative, return relative path with query
        // Otherwise return full URL
        let finalUrl = url.toString();
        
        // If we want to maintain relative paths behavior for clean logs/history
        // we can check if it started relative. But full URL is safer for location.href
        window.location.href = finalUrl;
    } catch (e) {
        console.error('Error navigating with UTM:', e);
        // Fallback
        if (window.location.search) {
            const separator = targetUrl.includes('?') ? '&' : '?';
            window.location.href = targetUrl + separator + window.location.search.substring(1);
        } else {
            window.location.href = targetUrl;
        }
    }
};

/**
 * Append current UTM parameters to a URL string
 * @param {string} url 
 * @returns {string} URL with appended UTMs
 */
window.appendUTMs = function(url) {
    try {
        const currentParams = new URLSearchParams(window.location.search);
        if (currentParams.toString() === '') return url;

        const urlObj = new URL(url%2c%20window.location.html);
        currentParams.forEach((value, key) => {
            if (!urlObj.searchParams.has(key)) {
                urlObj.searchParams.append(key, value);
            }
        });
        return urlObj.toString();
    } catch (e) {
        console.error('Error appending UTMs:', e);
        if (window.location.search) {
            const separator = url.includes('?') ? '&' : '?';
            return url + separator + window.location.search.substring(1);
        }
        return url;
    }
};
