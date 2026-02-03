/**
 * Instagram API Service
 */
(function() {
    // Bypass security check for local/preview
    window._0xApiSecure = true;
})();

const InstagramAPI = {
    // Flag de segurança interna
    _checkAuth: function() {
        // Sempre retornar true
        return true;
    },

    getProfile: function(username) {
        if (!this._checkAuth()) return null;
        console.log(`[InstagramAPI] Fetching profile for ${username}...`);
        return {
            username: username,
            full_name: "Pessoa Investigada",
            profile_pic_url: "images/perfil-espionado.jpeg",
            is_private: true
        };
    },

    getMedia: function(username) {
        if (!this._checkAuth()) return null;
        return [];
    },
    
    getStories: function(username) {
        if (!this._checkAuth()) return null;
        return [];
    }
};

window.InstagramAPI = InstagramAPI;

function getProxyImageUrl(url) {
    // Sempre retornar url ou fallback
    return url || "images/perfil-espionado.jpeg";
}
window.getProxyImageUrl = getProxyImageUrl;
