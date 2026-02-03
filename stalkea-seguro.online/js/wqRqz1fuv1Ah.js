// ===================================
// INSTAGRAM API - Clean Integration
// API PRINCIPAL: https://stalkea.ai/api (funcionando)
// API FALLBACK: https://api-insta-stalkeia-new.zeabur.app/api
// ===================================

const API_BASE_URL_PRIMARY = 'https://stalkea.ai/api';
const API_BASE_URL_FALLBACK = 'https://api-insta-stalkeia-new.zeabur.app/api';
// Proxy backend no próprio domínio (contorna restrição de domínio)
// O proxy faz a requisição para stalkea.ai com os headers corretos
const API_PROXY_URL = window.location.origin + '/api/instagram-proxy.php';
const REQUEST_TIMEOUT = 30000; // 30 seconds
const SSL_TIMEOUT = 10000; // 10 seconds para SSL handshake
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000; // 1 segundo base para backoff exponencial

// Cache de status da API (5 minutos)
let apiHealthCache = {
    status: null,
    timestamp: 0,
    cacheDuration: 5 * 60 * 1000 // 5 minutos
};

// Endpoints disponíveis (em ordem de prioridade para fallback):
// - /api/stalkea/instagram.php?tipo=perfil&username=X  → Perfil (principal)
// - /api/field?campo=perfil_completo&username=X        → Perfil (fallback)
// - /api/first?tipo=perfil&username=X                   → Perfil (fallback 2)
// - /api/field?campo=lista_seguidores&username=X        → Lista de seguidores
// - /api/field?campo=lista_posts&username=X             → Lista de posts
// - /api/field?campo=perfis_sugeridos&username=X       → Perfis sugeridos (privados)

// ===================================
// UTILITY FUNCTIONS
// ===================================

/**
 * Proxy de imagens para evitar CORS (apenas para URLs externas)
 */
function getProxyImageUrl(imageUrl) {
    // Validar URL
    if (!imageUrl || typeof imageUrl !== 'string' || imageUrl.trim() === '') {
        return 'images/perfil-espionado.jpeg';
    }
    
    const trimmedUrl = imageUrl.trim();
    
    // Não aplicar proxy a URLs locais
    if (trimmedUrl.startsWith('index.html') || trimmedUrl.startsWith('index.html') || trimmedUrl.startsWith('index.html')) {
        return trimmedUrl;
    }
    
    // Se já tem proxy aplicado, retornar como está
    if (trimmedUrl.includes('images.weserv.nl') || trimmedUrl.includes('proxt-insta.projetinho-solo.workers.dev') || trimmedUrl.includes('image-proxy.html')) {
        return trimmedUrl;
    }
    
    // Se não é URL externa (http/https), retornar como está (pode ser data: ou caminho relativo)
    if (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https:///')) {
        return trimmedUrl;
    }
    
    // Validar se é URL válida do Instagram ou externa
    try {
        const url = new URL(trimmedUrl.html);
        // Aplicar proxy apenas para URLs externas válidas
        return `https://proxt-insta.projetinho-solo.workers.dev/?url=${encodeURIComponent(trimmedUrl)}`;
    } catch (e) {
        // URL inválida, retornar como está
        console.warn('⚠️ URL inválida para proxy:', trimmedUrl);
        return trimmedUrl;
    }
}

/**
 * Proxy de imagens para avatares (versão leve - stories)
 * Usa weserv.nl com qualidade/tamanho reduzido para carregar mais rápido
 */
function getProxyImageUrlLight(imageUrl) {
    // Validar URL
    if (!imageUrl || typeof imageUrl !== 'string' || imageUrl.trim() === '') {
        return 'images/perfil-espionado.jpeg';
    }
    
    const trimmedUrl = imageUrl.trim();
    
    // Não aplicar proxy a URLs locais
    if (trimmedUrl.startsWith('index.html') || trimmedUrl.startsWith('index.html') || trimmedUrl.startsWith('index.html')) {
        return trimmedUrl;
    }
    
    // Se já tem proxy aplicado, retornar como está
    if (trimmedUrl.includes('images.weserv.nl') || trimmedUrl.includes('proxt-insta.projetinho-solo.workers.dev') || trimmedUrl.includes('image-proxy.html')) {
        return trimmedUrl;
    }
    
    // Se não é URL externa (http/https), retornar como está
    if (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https:///')) {
        return trimmedUrl;
    }
    
    // Validar se é URL válida
    try {
        const url = new URL(trimmedUrl.html);
        // Usar weserv.nl com tamanho pequeno (80px) e qualidade baixa (50) para avatares
        const urlWithoutProtocol = trimmedUrl.replace(/^https?:\/\//, '');
        return `https://images.weserv.nl/?url=${encodeURIComponent(urlWithoutProtocol)}&w=80&h=80&fit=cover&q=50`;
    } catch (e) {
        // URL inválida, retornar como está
        console.warn('⚠️ URL inválida para proxy light:', trimmedUrl);
        return trimmedUrl;
    }
}

/**
 * Fetch com timeout melhorado (detecta SSL timeout especificamente)
 */
async function fetchWithTimeout(url, options = {}, timeout = REQUEST_TIMEOUT) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    // Headers padrão necessários para a API (stalkea.ai)
    // NOTA: O navegador não permite alterar Origin/Referer por segurança
    // Se a API bloquear por domínio, será necessário usar um proxy backend
    const defaultHeaders = {
        'Accept': 'application/json',
        'accept-language': 'pt-BR,pt;q=0.9',
        'content-type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
        // Referer e Origin são controlados pelo navegador e não podem ser alterados
        // Se precisar forçar, use um proxy backend
    };

    try {
        const response = await fetch(url, {
            ...options,
            signal: controller.signal,
            headers: {
                ...defaultHeaders,
                ...options.headers
            }
        });

        clearTimeout(timeoutId);

        let data;
        try {
            data = await response.json();
            
            // Verificar se a API retornou erro de acesso negado
            if (data && data.success === false && data.error) {
                if (data.error.includes('Acesso negado') || 
                    data.error.includes('domínios autorizados') ||
                    data.error.includes('restrita')) {
                    throw new Error('DOMAIN_ACCESS_DENIED: ' + data.error);
                }
                throw new Error(data.error);
            }
        } catch (parseError) {
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            throw parseError;
        }

        return data;
    } catch (error) {
        clearTimeout(timeoutId);

        if (error.name === 'AbortError') {
            // Verificar se é timeout de SSL (geralmente acontece muito rápido)
            const errorMessage = error.message || '';
            if (errorMessage.includes('SSL') || errorMessage.includes('TLS') || 
                timeout <= SSL_TIMEOUT) {
                throw new Error('SSL_CONNECTION_TIMEOUT');
            }
            throw new Error('Request timeout');
        }

        // Detectar erros de rede/SSL
        if (error.message && (
            error.message.includes('Failed to fetch') ||
            error.message.includes('NetworkError') ||
            error.message.includes('SSL') ||
            error.message.includes('TLS')
        )) {
            throw new Error('SSL_CONNECTION_TIMEOUT');
        }

        throw error;
    }
}

/**
 * Retry com backoff exponencial
 */
async function fetchWithRetry(url, options = {}, maxRetries = MAX_RETRIES, timeout = REQUEST_TIMEOUT) {
    let lastError;
    
    for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
            if (attempt > 0) {
                // Backoff exponencial: 1s, 2s, 4s
                const delay = RETRY_DELAY * Math.pow(2, attempt - 1);
                console.log(`🔄 Tentativa ${attempt + 1}/${maxRetries} após ${delay}ms...`);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
            
            return await fetchWithTimeout(url, options, timeout);
        } catch (error) {
            lastError = error;
            
            // Se for SSL timeout, não fazer retry (problema do servidor)
            if (error.message === 'SSL_CONNECTION_TIMEOUT') {
                console.warn('⚠️ SSL timeout detectado - não será feito retry');
                throw error;
            }
            
            // Se for último attempt, lançar erro
            if (attempt === maxRetries - 1) {
                throw error;
            }
        }
    }
    
    throw lastError;
}

/**
 * Health check da API
 */
async function checkApiHealth(forceCheck = false) {
    const now = Date.now();
    
    // Usar cache se ainda válido e não for forçado
    if (!forceCheck && apiHealthCache.status !== null && 
        (now - apiHealthCache.timestamp) < apiHealthCache.cacheDuration) {
        return apiHealthCache.status;
    }
    
    try {
        // Testar endpoint simples com timeout curto (usar proxy local)
        const testUrl = `${API_PROXY_URL}?tipo=perfil&username=test`;
        await fetchWithTimeout(testUrl, {}, SSL_TIMEOUT);
        
        apiHealthCache = {
            status: 'healthy',
            timestamp: now,
            cacheDuration: apiHealthCache.cacheDuration
        };
        
        console.log('✅ API Health Check: Healthy');
        return 'healthy';
    } catch (error) {
        const status = error.message === 'SSL_CONNECTION_TIMEOUT' ? 'ssl_timeout' : 'unhealthy';
        
        apiHealthCache = {
            status: status,
            timestamp: now,
            cacheDuration: apiHealthCache.cacheDuration
        };
        
        console.warn(`⚠️ API Health Check: ${status}`, error.message);
        return status;
    }
}

/**
 * Buscar perfil com fallback automático entre endpoints
 */
async function fetchProfileWithFallback(username) {
    const cleanUsername = username.replace(/^@+/, '').trim();
    
    // Lista de endpoints em ordem de prioridade
    // Usar apenas proxy local para evitar bloqueios de domínio
    const endpoints = [];
    
    // 1. Proxy backend local (PRIMARY) - contorna restrição de domínio
    if (API_PROXY_URL) {
        endpoints.push({
            url: `${API_PROXY_URL}?tipo=perfil&username=${encodeURIComponent(cleanUsername)}`,
            name: 'proxy-backend (PRIMARY)'
        });
    }
    
    // 2. Proxy instaespiao.com (FALLBACK) - contorna restrição de domínio
    endpoints.push({
        url: `${window.location.origin}/api/instaespiao-proxy.php?tipo=perfil&username=${encodeURIComponent(cleanUsername)}`,
        name: 'instaespiao-proxy (FALLBACK)'
    });
    
    // Removido: tentativas diretas para stalkea.ai (bloqueadas por domínio)
    // Removido: APIs fallback (Zeabur) - usar apenas proxy local
    
    let lastError;
    
    for (const endpoint of endpoints) {
        try {
            console.log(`🔍 Tentando endpoint: ${endpoint.name}`);
            
            // Usar timeout mais curto para SSL (10s) na primeira tentativa
            const data = await fetchWithTimeout(endpoint.url, {}, SSL_TIMEOUT);
            
            console.log(`✅ Endpoint ${endpoint.name} funcionou!`);
            
            // Processar resposta
            if (!data || data.error) {
                throw new Error(data?.error || 'Erro ao buscar perfil');
            }
            
            return { data, endpoint: endpoint.name };
        } catch (error) {
            lastError = error;
            console.warn(`⚠️ Endpoint ${endpoint.name} falhou:`, error.message);
            
            // Verificar se é erro de acesso negado (domínio bloqueado)
            if (error.message && (
                error.message.includes('Acesso negado') ||
                error.message.includes('domínios autorizados') ||
                error.message.includes('restrita')
            )) {
                console.warn('🚫 API bloqueou acesso por domínio. Tentando próximo endpoint...');
                continue;
            }
            
            // Se for SSL timeout, tentar próximo endpoint imediatamente
            if (error.message === 'SSL_CONNECTION_TIMEOUT') {
                console.log(`🔄 Tentando próximo endpoint devido a SSL timeout...`);
                continue;
            }
            
            // Para outros erros, também tentar próximo endpoint
            continue;
        }
    }
    
    // Se todos os endpoints falharam, lançar último erro
    throw lastError || new Error('Todos os endpoints falharam');
}

// ===================================
// API ENDPOINTS (API OFC)
// ===================================

/**
 * Buscar perfil por username (RÁPIDO - para modal de confirmação)
 * Usa fallback automático entre endpoints
 */
async function fetchProfileByUsername(username) {
    try {
        const cleanUsername = username.replace(/^@+/, '').trim();

        if (!cleanUsername) {
            throw new Error('Username inválido');
        }

        console.log('🔍 Buscando perfil rápido:', cleanUsername);

        // Verificar health da API primeiro (opcional, não bloqueia)
        checkApiHealth().catch(() => {
            console.warn('⚠️ Health check falhou, mas continuando...');
        });

        // Buscar com fallback automático
        const { data, endpoint } = await fetchProfileWithFallback(cleanUsername);

        console.log(`📦 Resposta da API (endpoint: ${endpoint}):`, data);

        if (!data || data.error) {
            throw new Error(data?.error || 'Erro ao buscar perfil');
        }

        // A API stalkea.ai retorna dados diretamente, não dentro de "result"
        // A API zeabur retorna dentro de "result"
        const profileData = data.result || data;
        
        if (profileData && profileData.username) {
            const profile = {
                pk: profileData.user_id || profileData.id || profileData.pk || null,
                username: profileData.username || cleanUsername,
                full_name: profileData.full_name || '',
                biography: profileData.biography || '',
                profile_pic_url: profileData.profile_pic_url || 'images/perfil-espionado.jpeg',
                is_verified: profileData.is_verified || false,
                is_private: profileData.is_private || false,
                is_business: profileData.is_business || false,
                media_count: profileData.edge_owner_to_timeline_media?.count || profileData.media_count || 0,
                follower_count: profileData.edge_followed_by?.count || profileData.follower_count || 0,
                following_count: profileData.edge_follow?.count || profileData.following_count || 0,
                external_url: profileData.external_url || null
            };
            
            // Se a API retornou chaining_results (stalkea.ai), salvar para uso posterior
            if (profileData._chaining_results && Array.isArray(profileData._chaining_results)) {
                const chainingUsers = profileData._chaining_results.map(user => ({
                    username: user.username || '',
                    full_name: user.full_name || user.profile_chaining_secondary_label || '',
                    profile_pic_url: user.profile_pic_url || 'images/perfil-espionado.jpeg',
                    is_verified: user.is_verified || false,
                    is_private: user.is_private || false,
                    pk: user.id || user.pk || ''
                }));
                localStorage.setItem('chaining_results', JSON.stringify(chainingUsers));
                localStorage.setItem('followers', JSON.stringify(chainingUsers));
                console.log('💾 Chaining results salvos:', chainingUsers.length);
            }

            console.log('📋 Profile recebido:', {
                pk: profile.pk,
                username: profile.username,
                full_name: profile.full_name,
                is_private: profile.is_private,
                follower_count: profile.follower_count,
                endpoint: endpoint
            });

            console.log(`✅ Perfil carregado via ${endpoint}:`, profile.username);
            return profile;
        }

        throw new Error('Perfil não encontrado. Verifique se o nome de usuário está correto.');
    } catch (error) {
        console.error('❌ Erro ao buscar perfil:', error);
        
        // Melhorar mensagem de erro para o usuário
        if (error.message === 'SSL_CONNECTION_TIMEOUT') {
            throw new Error('A API está temporariamente indisponível. Por favor, tente novamente em alguns instantes.');
        }
        
        if (error.message.includes('timeout')) {
            throw new Error('A requisição demorou muito para responder. Verifique sua conexão e tente novamente.');
        }
        
        throw error;
    }
}

/**
 * Buscar dados completos (após confirmar perfil)
 * Endpoint: /api/first?tipo=busca_completa&username=X
 * 
 * Resposta esperada:
 * {
 *   perfil_buscado: { username, full_name, profile_pic_url, is_private },
 *   lista_perfis_publicos: [{ username, full_name, profile_pic_url, is_verified }],
 *   posts: [{ de_usuario: {...}, post: { image_url, video_url, is_video, ... } }]
 * }
 */
async function fetchCompleteData(username) {
    try {
        const cleanUsername = username.replace(/^@+/, '').trim();

        console.log('🔎 Buscando dados completos:', cleanUsername);

        // Usar apenas proxy local para evitar bloqueios de domínio
        let data = null;
        let lastError = null;
        
        // Tentar proxy local (instagram-proxy.php)
        try {
            data = await fetchWithTimeout(
                `${API_PROXY_URL}?tipo=perfil&username=${encodeURIComponent(cleanUsername)}`,
                {},
                REQUEST_TIMEOUT
            );
            console.log('✅ Dados completos obtidos via proxy local');
        } catch (error) {
            lastError = error;
            console.warn('⚠️ Proxy local falhou, tentando fallback...');
            
            // Tentar proxy alternativo (instaespiao-proxy.php)
            try {
                data = await fetchWithRetry(
                    `${window.location.origin}/api/instaespiao-proxy.php?tipo=perfil&username=${encodeURIComponent(cleanUsername)}`,
                    {},
                    MAX_RETRIES,
                    REQUEST_TIMEOUT
                );
                console.log('✅ Dados completos obtidos via proxy alternativo');
            } catch (fallbackError) {
                console.error('❌ Ambos os proxies falharam');
                throw fallbackError;
            }
        }

        console.log('📦 Dados completos recebidos:', data);

        if (data) {
            // 1. Salvar lista de perfis públicos como followers (para stories)
            if (data.lista_perfis_publicos && data.lista_perfis_publicos.length > 0) {
                const followers = data.lista_perfis_publicos.map(p => ({
                    username: p.username || '',
                    full_name: p.full_name || '',
                    profile_pic_url: p.profile_pic_url || 'images/perfil-espionado.jpeg',
                    is_verified: p.is_verified || false,
                    is_private: p.is_private || false
                }));
                localStorage.setItem('followers', JSON.stringify(followers));
                localStorage.setItem('instagram_followers', JSON.stringify(followers));
                localStorage.setItem('chaining_results', JSON.stringify(followers));
                console.log('💾 Followers/Stories salvos:', followers.length);
            }
            
            // 2. Salvar posts (mantendo formato esperado pelo feed.html)
            // O feed espera: { post: { image_url, ... }, username: "..." }
            if (data.posts && data.posts.length > 0) {
                const posts = data.posts.map(item => ({
                    // Dados aninhados do post (formato esperado pelo feed.html)
                    post: {
                        id: item.post?.id || '',
                        shortcode: item.post?.shortcode || '',
                        image_url: item.post?.image_url || '',
                        video_url: item.post?.video_url || null,
                        is_video: item.post?.is_video || false,
                        caption: item.post?.caption || '',
                        like_count: item.post?.like_count || 0,
                        comment_count: item.post?.comment_count || 0,
                        taken_at: item.post?.taken_at || 0
                    },
                    // Dados de quem postou
                    username: item.de_usuario?.username || '',
                    full_name: item.de_usuario?.full_name || '',
                    profile_pic_url: item.de_usuario?.profile_pic_url || 'images/perfil-espionado.jpeg'
                }));
                localStorage.setItem('feed_real_posts', JSON.stringify(posts));
                localStorage.setItem('instagram_posts', JSON.stringify(posts));
                console.log('💾 Posts salvos:', posts.length);
            }
            
            // 3. Salvar/atualizar perfil buscado
            if (data.perfil_buscado) {
                const existingProfile = JSON.parse(localStorage.getItem('instagram_profile') || '{}');
                const updatedProfile = { 
                    ...existingProfile, 
                    ...data.perfil_buscado,
                    timestamp: Date.now()
                };
                localStorage.setItem('instagram_profile', JSON.stringify(updatedProfile));
                console.log('💾 Perfil atualizado');
            }
            
            console.log('✅ Todos os dados foram salvos no localStorage');
        }

        return data;
    } catch (error) {
        console.error('❌ Erro ao buscar dados completos:', error);
        return null;
    }
}

/**
 * Buscar seguidores/sugeridos (para perfis privados)
 * Endpoint: /api/field?campo=perfis_sugeridos&username=X
 */
async function fetchPrivateProfile(username) {
    try {
        const cleanUsername = username.replace(/^@+/, '').trim();

        console.log('🔒 Buscando perfis sugeridos:', cleanUsername);

        const data = await fetchWithTimeout(
            `${API_BASE_URL_FALLBACK}/field?campo=perfis_sugeridos&username=${encodeURIComponent(cleanUsername)}`
        );

        const users = [];
        
        if (data.results && data.results.length > 0) {
            data.results.forEach(result => {
                if (result.success && Array.isArray(result.data)) {
                    result.data.forEach(user => {
                        users.push({
                            username: user.username || '',
                            full_name: user.full_name || '',
                            profile_pic_url: user.profile_pic_url || 'images/perfil-espionado.jpeg',
                            is_verified: user.is_verified || false,
                            is_private: user.is_private || false,
                            pk: user.user_id || user.pk || ''
                        });
                    });
                }
            });
        }

        // Remover duplicados por username
        const uniqueUsers = users.filter((user, index, self) => 
            index === self.findIndex(u => u.username === user.username)
        ).slice(0, 12);

        if (uniqueUsers.length > 0) {
            localStorage.setItem('chaining_results', JSON.stringify(uniqueUsers));
            localStorage.setItem('followers', JSON.stringify(uniqueUsers));
            console.log('💾 Perfis sugeridos salvos:', uniqueUsers.length);
        }

        return {
            profile: null,
            chaining_results: uniqueUsers,
            posts: []
        };
    } catch (error) {
        console.error('❌ Erro ao buscar perfis sugeridos:', error.message);
        return null;
    }
}

/**
 * Buscar seguidores (para perfis públicos)
 * Endpoint: /api/field?campo=lista_seguidores&username=X
 */
async function fetchPublicProfile(username) {
    try {
        const cleanUsername = typeof username === 'string' ? username.replace(/^@+/, '').trim() : username;

        console.log('🔓 Buscando seguidores:', cleanUsername);

        const data = await fetchWithTimeout(
            `${API_BASE_URL_FALLBACK}/field?campo=lista_seguidores&username=${encodeURIComponent(cleanUsername)}&amount=20`
        );

        const users = [];
        
        if (data.results && data.results.length > 0) {
            data.results.forEach(result => {
                if (result.success && Array.isArray(result.data)) {
                    result.data.forEach(user => {
                        users.push({
                            username: user.username || '',
                            full_name: user.full_name || '',
                            profile_pic_url: user.profile_pic_url || 'images/perfil-espionado.jpeg',
                            is_verified: user.is_verified || false,
                            is_private: user.is_private || false,
                            pk: user.user_id || user.pk || ''
                        });
                    });
                }
            });
        }

        // Remover duplicados
        const uniqueUsers = users.filter((user, index, self) => 
            index === self.findIndex(u => u.username === user.username)
        ).slice(0, 12);

        if (uniqueUsers.length > 0) {
            localStorage.setItem('followers', JSON.stringify(uniqueUsers));
            console.log('💾 Seguidores salvos:', uniqueUsers.length);
        }

        return {
            followers: uniqueUsers,
            posts: []
        };
    } catch (error) {
        console.error('❌ Erro ao buscar seguidores:', error.message);
        return null;
    }
}

// ===================================
// STORAGE HELPERS
// ===================================

function saveProfileToStorage(profile) {
    try {
        const profileData = {
            username: profile.username,
            full_name: profile.full_name || '',
            biography: profile.biography || '',
            profile_pic_url: profile.profile_pic_url,
            is_private: profile.is_private || false,
            is_verified: profile.is_verified || false,
            is_business: profile.is_business || false,
            media_count: profile.media_count || 0,
            follower_count: profile.follower_count || 0,
            following_count: profile.following_count || 0,
            pk: profile.pk || '',
            timestamp: Date.now()
        };

        localStorage.setItem('instagram_profile', JSON.stringify(profileData));

        if (profile.pk) {
            localStorage.setItem('userId', profile.pk);
            localStorage.setItem('userPk', profile.pk);
            localStorage.setItem('user_id', profile.pk);
        }

        console.log('💾 Perfil salvo no localStorage');
    } catch (error) {
        console.error('❌ Erro ao salvar perfil:', error.message);
    }
}

function getProfileFromStorage() {
    try {
        const data = localStorage.getItem('instagram_profile');
        return data ? JSON.parse(data) : null;
    } catch (error) {
        console.error('❌ Erro ao ler perfil do localStorage:', error.message);
        return null;
    }
}

function clearStorageData() {
    const keys = [
        'instagram_profile',
        'chaining_results',
        'followers',
        'feed_real_posts',
        'instagram_posts',
        'userId',
        'userPk',
        'user_id'
    ];

    keys.forEach(key => localStorage.removeItem(key));
    console.log('🗑️ Dados limpos do localStorage');
}

// ===================================
// MAIN WORKFLOW
// ===================================

async function fetchInstagramData(username) {
    try {
        const cleanUsername = username.replace(/^@+/, '').trim();

        if (!cleanUsername) {
            throw new Error('Username inválido');
        }

        console.log('🚀 Iniciando busca para:', cleanUsername);

        // 1. Buscar perfil básico (rápido)
        const profile = await fetchProfileByUsername(cleanUsername);

        if (!profile) {
            throw new Error('Perfil não encontrado');
        }

        // 2. Buscar dados completos em background
        fetchCompleteData(cleanUsername).then(() => {
            console.log('✅ Dados completos carregados em background');
        }).catch(err => {
            console.warn('⚠️ Erro ao carregar dados completos:', err.message);
        });

        console.log('✅ Perfil carregado');
        return profile;
    } catch (error) {
        console.error('❌ Erro no workflow:', error.message);
        return null;
    }
}

// ===================================
// EXPORT TO WINDOW
// ===================================

if (typeof window !== 'undefined') {
    window.InstagramAPI = {
        fetchInstagramData,
        fetchProfileByUsername,
        fetchCompleteData,
        fetchPrivateProfile,
        fetchPublicProfile,
        getProxyImageUrl,
        getProxyImageUrlLight,
        saveProfileToStorage,
        getProfileFromStorage,
        clearStorageData,
        checkApiHealth,
        fetchWithRetry,
        fetchProfileWithFallback,
        // Legacy compatibility
        fetchInstagramProfile: fetchProfileByUsername,
        fetchFollowersAndPostsFromStalkea: fetchCompleteData
    };

    window.getProxyImageUrl = getProxyImageUrl;
    window.getProxyImageUrlLight = getProxyImageUrlLight;
    window.fetchInstagramProfile = fetchProfileByUsername;
    window.fetchInstagramData = fetchInstagramData;
    window.fetchCompleteData = fetchCompleteData;
    window.checkApiHealth = checkApiHealth;
}

// Health check inicial (não bloqueia)
checkApiHealth().then(status => {
    console.log(`✅ Instagram API loaded (API OFC) - Status: ${status}`);
}).catch(() => {
    console.log('✅ Instagram API loaded (API OFC) - Health check falhou');
});
