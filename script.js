
const API_URL = "https://graphql.anilist.co";

const characterGrid = document.getElementById("characterGrid");
const searchInput = document.getElementById("searchInput");
const searchButton = document.getElementById("searchButton");
const status = document.getElementById("status");
const prevButton = document.getElementById("prevButton");
const nextButton = document.getElementById("nextButton");
const pageNumber = document.getElementById("pageNumber");
const modal = document.getElementById("characterModal");
const modalBody = document.getElementById("modalBody");
const closeModal = document.getElementById("closeModal");

let currentPage = 1;
let currentSearch = "";
let hasNextPage = false;

const characterFields = `
    id
    name {
        full
        native
        alternative
    }
    image {
        large
    }
    favourites
    description(asHtml: false)
    siteUrl
    media(sort: POPULARITY_DESC, perPage: 8) {
        nodes {
            title {
                romaji
                english
            }
            type
        }
    }
`;

async function apiRequest(query, variables = {}) {
    const response = await fetch(API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
        },
        body: JSON.stringify({
            query,
            variables
        })
    });

    const result = await response.json();

    if (!response.ok || result.errors) {
        throw new Error(result.errors?.[0]?.message || "Erro na comunicação com a API.");
    }

    return result.data;
}

function showStatus(message) {
    status.textContent = message;
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

async function loadCharacters() {
    characterGrid.innerHTML = "";
    showStatus("Carregando personagens...");

    prevButton.disabled = true;
    nextButton.disabled = true;
    searchButton.disabled = true;

    const query = `
        query ($page: Int, $search: String) {
            Page(page: $page, perPage: 24) {
                pageInfo {
                    currentPage
                    hasNextPage
                }
                characters(search: $search, sort: FAVOURITES_DESC) {
                    ${characterFields}
                }
            }
        }
    `;

    try {
        const data = await apiRequest(query, {
            page: currentPage,
            search: currentSearch || null
        });

        const result = data.Page;
        const characters = result.characters;

        hasNextPage = result.pageInfo.hasNextPage;

        if (characters.length === 0) {
            showStatus("Nenhum personagem encontrado.");
            pageNumber.textContent = `Página ${currentPage}`;
            return;
        }

        characters.forEach(character => {
            const card = document.createElement("article");
            card.className = "character-card";

            card.innerHTML = `
                <img src="${escapeHTML(character.image?.large || "")}" alt="${escapeHTML(character.name.full)}" loading="lazy">
                <div class="card-info">
                    <h3>${escapeHTML(character.name.full)}</h3>
                    <p>★ ${Number(character.favourites || 0).toLocaleString("pt-BR")} favoritos</p>
                    <button class="details-button">Ver detalhes</button>
                </div>
            `;

            card.querySelector(".details-button").addEventListener("click", () => {
                showCharacterDetails(character.id);
            });

            characterGrid.appendChild(card);
        });

        pageNumber.textContent = `Página ${currentPage}`;
        prevButton.disabled = currentPage <= 1;
        nextButton.disabled = !hasNextPage;

        showStatus(`${characters.length} personagens encontrados.`);
    } catch (error) {
        showStatus("Erro ao carregar personagens. Tente novamente.");
        console.error(error);
    } finally {
        searchButton.disabled = false;
    }
}

function searchCharacters() {
    currentSearch = searchInput.value.trim();
    currentPage = 1;
    loadCharacters();
}

async function showCharacterDetails(id) {
    modal.classList.add("active");
    modalBody.innerHTML = "<p>Carregando informações...</p>";

    const query = `
        query ($id: Int) {
            Character(id: $id) {
                ${characterFields}
            }
        }
    `;

    try {
        const data = await apiRequest(query, { id });
        const character = data.Character;

        const animeList = character.media?.nodes || [];

        modalBody.innerHTML = `
            <div class="modal-character">
                <img src="${escapeHTML(character.image?.large || "")}" alt="${escapeHTML(character.name.full)}">
                <div>
                    <span class="tag">PERSONAGEM</span>
                    <h2>${escapeHTML(character.name.full)}</h2>
                    <p>Nome japonês: ${escapeHTML(character.name.native || "Não informado")}</p>
                    <p>Favoritos: ${Number(character.favourites || 0).toLocaleString("pt-BR")}</p>
                    <p><a href="${escapeHTML(character.siteUrl || "#")}" target="_blank" rel="noopener noreferrer">Ver no AniList</a></p>
                </div>
            </div>

            <h3>Outros nomes</h3>
            <p class="modal-about">${escapeHTML(character.name.alternative?.join(", ") || "Nenhum nome alternativo informado.")}</p>

            <h3>Sobre o personagem</h3>
            <p class="modal-about">${escapeHTML(character.description || "Nenhuma descrição disponível.")}</p>

            <h3>Animes em que aparece</h3>
            <div class="anime-list">
                ${animeList.length ? animeList.map(item => `
                    <div class="anime-item">
                        ${escapeHTML(item.title.english || item.title.romaji || "Anime desconhecido")}
                        <span> — ${escapeHTML(item.type || "Anime")}</span>
                    </div>
                `).join("") : "<p>Nenhum anime encontrado.</p>"}
            </div>
        `;
    } catch (error) {
        modalBody.innerHTML = "<p>Não foi possível carregar os detalhes deste personagem.</p>";
        console.error(error);
    }
}

searchButton.addEventListener("click", searchCharacters);

searchInput.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        searchCharacters();
    }
});

prevButton.addEventListener("click", () => {
    if (currentPage > 1) {
        currentPage--;
        loadCharacters();
    }
});

nextButton.addEventListener("click", () => {
    if (hasNextPage) {
        currentPage++;
        loadCharacters();
    }
});

closeModal.addEventListener("click", () => {
    modal.classList.remove("active");
});

modal.addEventListener("click", event => {
    if (event.target === modal) {
        modal.classList.remove("active");
    }
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        modal.classList.remove("active");
    }
});

loadCharacters();
