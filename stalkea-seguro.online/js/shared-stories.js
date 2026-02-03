// ============================================
// SHARED STORIES - Funções Compartilhadas
// ============================================

/**
 * Mascara um username (mostra 3 letras + *****)
 * @param {string} username - Username a mascarar
 * @returns {string} - Username mascarado
 */
function maskUsername(username) {
    if (!username || username.length === 0) {
        return 'xxx*****';
    }
    
    // Remover emojis e caracteres especiais, mantendo apenas letras, números, . e _
    const cleanUsername = username.replace(/[^\w.]/g, '');
    
    // Se o username já contém asteriscos, extrair as letras antes dos asteriscos
    if (cleanUsername.includes('*')) {
        const lettersOnly = cleanUsername.split('*')[0];
        if (lettersOnly.length >= 3) {
            return lettersOnly.substring(0, 3) + '*****';
        } else if (lettersOnly.length > 0) {
            return lettersOnly + '*****';
        }
        return 'xxx*****';
    }
    
    // Se após limpeza não sobrou nada, retornar padrão
    if (cleanUsername.length === 0) {
        return 'xxx*****';
    }
    
    // Mostrar 3 letras + *****
    const visibleChars = cleanUsername.length >= 3 ? cleanUsername.substring(0, 3) : cleanUsername;
    return visibleChars + '*****';
}

/**
 * Proxy de imagens para evitar CORS (apenas para URLs externas)
 * @param {string} imageUrl - URL da imagem
 * @returns {string} - URL com proxy se necessário
 */
function getProxyImageUrl(imageUrl) {
    if (!imageUrl || imageUrl.trim() === '') {
        return 'images/perfil-espionado.jpeg';
    }
    // Não aplicar proxy a URLs locais
    if (imageUrl.startsWith('index.html') || imageUrl.startsWith('index.html') || imageUrl.startsWith('index.html')) {
        return imageUrl;
    }
    // Se já tem proxy, retornar como está
    if (imageUrl.includes('images.weserv.nl') || imageUrl.includes('proxt-insta.projetinho-solo.workers.dev')) {
        return imageUrl;
    }
    // Só aplicar proxy a URLs externas (http/https)
    if (!imageUrl.startsWith('http')) {
        return imageUrl;
    }
    return `https://proxt-insta.projetinho-solo.workers.dev/?url=${encodeURIComponent(imageUrl)}`;
}

/**
 * Proxy de imagens para avatares (versão leve - stories)
 * Usa weserv.nl com qualidade/tamanho reduzido para carregar mais rápido
 * @param {string} imageUrl - URL da imagem
 * @returns {string} - URL com proxy leve se necessário
 */
function getProxyImageUrlLight(imageUrl) {
    if (!imageUrl || imageUrl.trim() === '') {
        return 'images/perfil-espionado.jpeg';
    }
    if (imageUrl.startsWith('index.html') || imageUrl.startsWith('index.html') || imageUrl.startsWith('index.html')) {
        return imageUrl;
    }
    if (imageUrl.includes('images.weserv.nl') || imageUrl.includes('proxt-insta.projetinho-solo.workers.dev')) {
        return imageUrl;
    }
    if (!imageUrl.startsWith('http')) {
        return imageUrl;
    }
    // Usar weserv.nl com tamanho pequeno (80px) e qualidade baixa (50) para avatares
    const urlWithoutProtocol = imageUrl.replace(/^https?:\/\//, '');
    return `https://images.weserv.nl/?url=${encodeURIComponent(urlWithoutProtocol)}&w=80&h=80&fit=cover&q=50`;
}

// Tornar funções disponíveis globalmente
if (typeof window !== 'undefined') {
    window.maskUsername = maskUsername;
    window.getProxyImageUrl = getProxyImageUrl;
    window.getProxyImageUrlLight = getProxyImageUrlLight;
}
