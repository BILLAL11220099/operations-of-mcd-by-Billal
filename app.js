// ==========================================
// 🔴 IMPORTANT: FIREBASE CONFIGURATION 🔴
// PASTE YOUR CONFIG FROM FIREBASE BELOW:
// ==========================================
const firebaseConfig = {
  apiKey: "AIzaSyChPuBq7YyudBtw3tXfPjI_BtI5vWZO3Rc",
  authDomain: "opshub-fe826.firebaseapp.com",
  projectId: "opshub-fe826",
  storageBucket: "opshub-fe826.firebasestorage.app",
  messagingSenderId: "1016769543381",
  appId: "1:1016769543381:web:e592d2ef6f4d74f52df65c",
  measurementId: "G-TH5VVE26RY"
};

// Initialize Firebase
let db = null;
if (firebaseConfig.apiKey !== "YOUR_API_KEY") {
  firebase.initializeApp(firebaseConfig);
  db = firebase.firestore();
}

// Local State (for rendering)
let state = {
  inventory: [],
  procedures: [],
  feed: [],
  notes: [],
  checklist: []
};

// ================= HELPERS =================
function askCode(action) {
  const code = prompt(`Enter manager code to ${action}:`);
  if (code !== "billal") {
    if (code !== null) alert("Incorrect code. Access denied.");
    return false;
  }
  return true;
}

function deleteFromDB(collection, id, stateKey, renderFn) {
  if (!askCode("delete this item")) return;
  if (db) {
    db.collection(collection).doc(id).delete();
  } else {
    state[stateKey] = state[stateKey].filter(item => item.id !== id);
    localStorage.setItem('opshub_state', JSON.stringify(state));
    renderFn();
  }
}

// Initialize State
function init() {
  if (!db) {
    alert("⚠️ Firebase is not configured! Falling back to local storage.");
    fallbackInit();
    return;
  }

  db.collection("inventory").onSnapshot((snapshot) => {
    state.inventory = [];
    snapshot.forEach((doc) => {
      state.inventory.push({ id: doc.id, ...doc.data() });
    });
    if (state.inventory.length === 0 && window.INITIAL_INVENTORY) {
      window.INITIAL_INVENTORY.forEach(item => {
        db.collection("inventory").doc(item.id).set(item);
      });
    } else {
      renderInventory(document.getElementById('inventory-search').value);
    }
  });

  db.collection("procedures").orderBy("timestamp", "desc").onSnapshot((snapshot) => {
    state.procedures = [];
    snapshot.forEach((doc) => {
      state.procedures.push({ id: doc.id, ...doc.data() });
    });
    if (state.procedures.length === 0 && window.INITIAL_PROCEDURES) {
      window.INITIAL_PROCEDURES.forEach(proc => {
        db.collection("procedures").doc(proc.id).set(proc);
      });
    } else {
      renderProcedures();
    }
  });

  db.collection("feed").orderBy("timestamp", "desc").onSnapshot((snapshot) => {
    state.feed = [];
    snapshot.forEach((doc) => {
      state.feed.push({ id: doc.id, ...doc.data() });
    });
    renderFeed();
  });

  db.collection("notes").orderBy("timestamp", "desc").onSnapshot((snapshot) => {
    state.notes = [];
    snapshot.forEach((doc) => {
      state.notes.push({ id: doc.id, ...doc.data() });
    });
    renderNotes();
  });
}

function fallbackInit() {
  const savedState = localStorage.getItem('opshub_state');
  if (savedState) state = JSON.parse(savedState);
  else {
    if (window.INITIAL_INVENTORY) state.inventory = window.INITIAL_INVENTORY;
    if (window.INITIAL_PROCEDURES) state.procedures = window.INITIAL_PROCEDURES;
    localStorage.setItem('opshub_state', JSON.stringify(state));
  }
  renderInventory();
  renderProcedures();
  renderFeed();
  renderNotes();
}

// ================= ROUTING & LOGIN =================
const loginBtn = document.getElementById('btn-login');
const loginScreen = document.getElementById('login-screen');
const appContainer = document.getElementById('app-container');
const navItems = document.querySelectorAll('.nav-item');
const viewSections = document.querySelectorAll('.view-section');

loginBtn.addEventListener('click', () => {
  loginScreen.style.opacity = '0';
  setTimeout(() => {
    loginScreen.style.display = 'none';
    appContainer.classList.add('active');
  }, 500);
});

navItems.forEach(item => {
  item.addEventListener('click', () => {
    navItems.forEach(nav => nav.classList.remove('active'));
    item.classList.add('active');
    const targetId = item.getAttribute('data-target');
    viewSections.forEach(section => section.classList.remove('active'));
    document.getElementById(targetId).classList.add('active');
  });
});


// ================= INVENTORY =================
const inventoryList = document.getElementById('inventory-list');
const searchInput = document.getElementById('inventory-search');
const modalInventory = document.getElementById('modal-inventory');
const formInventory = document.getElementById('form-inventory');
const btnAddInventory = document.getElementById('btn-add-inventory');

let currentCategoryFilter = 'All';

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    e.target.classList.add('active');
    currentCategoryFilter = e.target.getAttribute('data-filter');
    renderInventory(searchInput.value);
  });
});

function renderInventory(filterQuery = '') {
  inventoryList.innerHTML = '';
  const query = filterQuery.toLowerCase();

  const filtered = state.inventory.filter(item => {
    const searchString = `${item.name} ${item.category} ${item.innerDetails} ${item.caseDetails}`.toLowerCase();
    const matchesSearch = searchString.includes(query);
    let matchesCategory = true;
    if (currentCategoryFilter !== 'All') {
      const cat = (item.category || '').toLowerCase();
      const filter = currentCategoryFilter.toLowerCase();
      if (filter === 'raw') matchesCategory = cat.includes('raw') || cat.includes('food') || cat.includes('meat');
      else if (filter === 'cooler') matchesCategory = cat.includes('cooler') || cat.includes('beverage') || cat.includes('condiment');
      else if (filter === 'paper') matchesCategory = cat.includes('paper') || cat.includes('cup') || cat.includes('packaging') || cat.includes('lid');
      else matchesCategory = cat.includes(filter);
    }
    return matchesSearch && matchesCategory;
  });

  filtered.forEach(item => {
    const card = document.createElement('div');
    card.className = 'inventory-card glass-panel';
    card.innerHTML = `
      <span class="category">${item.category || ''}</span>
      <h3>${item.name || ''}</h3>
      <div class="detail-row">
        <span class="detail-label">Inner Details</span>
        <span>${item.innerDetails || ''}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Case Details</span>
        <span>${item.caseDetails || ''}</span>
      </div>
      <div class="card-actions" style="display:flex; gap:0.5rem; margin-top:1rem;">
        <button class="btn btn-primary" onclick="editInventory('${item.id}')" style="flex:1;">
          <i class="ph ph-pencil-simple"></i> Edit
        </button>
        <button class="btn btn-danger" onclick="deleteInventory('${item.id}')" style="flex:1;">
          <i class="ph ph-trash"></i> Delete
        </button>
      </div>
    `;
    inventoryList.appendChild(card);
  });
}

searchInput.addEventListener('input', (e) => renderInventory(e.target.value));

btnAddInventory.addEventListener('click', () => {
  if (!askCode("add an item")) return;
  formInventory.reset();
  document.getElementById('inv-id').value = '';
  document.getElementById('inventory-modal-title').innerText = 'Add Inventory Item';
  modalInventory.classList.add('active');
});

window.editInventory = (id) => {
  if (!askCode("edit this item")) return;
  const item = state.inventory.find(i => i.id === id);
  if (!item) return;
  document.getElementById('inv-id').value = item.id;
  document.getElementById('inv-category').value = item.category;
  document.getElementById('inv-name').value = item.name;
  document.getElementById('inv-inner').value = item.innerDetails;
  document.getElementById('inv-case').value = item.caseDetails;
  document.getElementById('inventory-modal-title').innerText = 'Edit Inventory Item';
  modalInventory.classList.add('active');
};

window.deleteInventory = (id) => {
  deleteFromDB("inventory", id, "inventory", () => renderInventory(searchInput.value));
};

formInventory.addEventListener('submit', (e) => {
  e.preventDefault();
  const id = document.getElementById('inv-id').value || 'item_' + Date.now();
  const newItem = {
    category: document.getElementById('inv-category').value,
    name: document.getElementById('inv-name').value,
    innerDetails: document.getElementById('inv-inner').value,
    caseDetails: document.getElementById('inv-case').value,
    lidInfo: 'N/A'
  };
  if (db) {
    db.collection("inventory").doc(id).set(newItem);
  } else {
    newItem.id = id;
    const idx = state.inventory.findIndex(i => i.id === id);
    if (idx >= 0) state.inventory[idx] = newItem;
    else state.inventory.unshift(newItem);
    localStorage.setItem('opshub_state', JSON.stringify(state));
    renderInventory(searchInput.value);
  }
  modalInventory.classList.remove('active');
});


// ================= PROCEDURES =================
const modalProcedure = document.getElementById('modal-procedure');
const btnAddProcedure = document.getElementById('btn-add-procedure');
const formProcedure = document.getElementById('form-procedure');
const procImageUpload = document.getElementById('proc-image-upload');
const procImagePreview = document.getElementById('proc-image-preview');
const procImageContainer = document.getElementById('proc-image-preview-container');
const btnRemoveProcImage = document.getElementById('remove-proc-image');
const proceduresList = document.getElementById('procedures-list');

let currentProcImageBase64 = null;

btnAddProcedure.addEventListener('click', () => {
  if (!askCode("add a procedure")) return;
  formProcedure.reset();
  document.getElementById('proc-id').value = '';
  document.getElementById('proc-modal-title').innerText = 'Add Procedure';
  currentProcImageBase64 = null;
  procImageContainer.classList.remove('active');
  modalProcedure.classList.add('active');
});

window.editProcedure = (id) => {
  if (!askCode("edit this procedure")) return;
  const proc = state.procedures.find(p => p.id === id);
  if (!proc) return;
  document.getElementById('proc-id').value = proc.id;
  document.getElementById('proc-title').value = proc.title;
  document.getElementById('proc-desc').value = proc.desc;
  if (proc.image) {
    currentProcImageBase64 = proc.image;
    procImagePreview.src = currentProcImageBase64;
    procImageContainer.classList.add('active');
  } else {
    currentProcImageBase64 = null;
    procImageContainer.classList.remove('active');
  }
  document.getElementById('proc-modal-title').innerText = 'Edit Procedure';
  modalProcedure.classList.add('active');
};

window.deleteProcedure = (id) => {
  deleteFromDB("procedures", id, "procedures", renderProcedures);
};

procImageUpload.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = function(event) {
      currentProcImageBase64 = event.target.result;
      procImagePreview.src = currentProcImageBase64;
      procImageContainer.classList.add('active');
    };
    reader.readAsDataURL(file);
  }
});

btnRemoveProcImage.addEventListener('click', () => {
  currentProcImageBase64 = null;
  procImageContainer.classList.remove('active');
  procImageUpload.value = '';
});

formProcedure.addEventListener('submit', (e) => {
  e.preventDefault();
  const id = document.getElementById('proc-id').value || 'proc_' + Date.now();
  const newProc = {
    title: document.getElementById('proc-title').value,
    desc: document.getElementById('proc-desc').value,
    image: currentProcImageBase64,
    date: new Date().toLocaleDateString(),
    timestamp: Date.now()
  };
  if (db) {
    db.collection("procedures").doc(id).set(newProc);
  } else {
    newProc.id = id;
    const idx = state.procedures.findIndex(p => p.id === id);
    if (idx >= 0) state.procedures[idx] = newProc;
    else state.procedures.unshift(newProc);
    localStorage.setItem('opshub_state', JSON.stringify(state));
    renderProcedures();
  }
  modalProcedure.classList.remove('active');
});

function renderProcedures() {
  proceduresList.innerHTML = '';
  state.procedures.forEach(proc => {
    const card = document.createElement('div');
    card.className = 'inventory-card glass-panel';
    card.innerHTML = `
      <div style="margin-bottom: 1rem;">
        ${proc.image ? `<img src="${proc.image}" style="width:100%; height:150px; object-fit:cover; border-radius:8px; margin-bottom:1rem;">` : ''}
        <h3>${proc.title}</h3>
        <p style="font-size: 0.9rem; margin-top: 0.5rem; white-space: pre-line;">${proc.desc}</p>
      </div>
      <div style="font-size: 0.8rem; color: var(--text-secondary); margin-bottom:0.8rem;">Added: ${proc.date}</div>
      <div style="display:flex; gap:0.5rem;">
        <button class="btn btn-primary" onclick="editProcedure('${proc.id}')" style="flex:1; padding:0.4rem 0.8rem; font-size:0.8rem;">
          <i class="ph ph-pencil-simple"></i> Edit
        </button>
        <button class="btn btn-danger" onclick="deleteProcedure('${proc.id}')" style="flex:1; padding:0.4rem 0.8rem; font-size:0.8rem;">
          <i class="ph ph-trash"></i> Delete
        </button>
      </div>
    `;
    proceduresList.appendChild(card);
  });
}


// ================= NEWS FEED =================
const feedImageUpload = document.getElementById('feed-image-upload');
const feedImagePreview = document.getElementById('feed-image-preview');
const feedImageContainer = document.getElementById('feed-image-preview-container');
const btnRemoveFeedImage = document.getElementById('remove-feed-image');
const btnPostFeed = document.getElementById('btn-post-feed');
const feedText = document.getElementById('feed-text');
const feedPosts = document.getElementById('feed-posts');

let currentFeedImageBase64 = null;

feedImageUpload.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = function(event) {
      currentFeedImageBase64 = event.target.result;
      feedImagePreview.src = currentFeedImageBase64;
      feedImageContainer.classList.add('active');
    };
    reader.readAsDataURL(file);
  }
});

btnRemoveFeedImage.addEventListener('click', () => {
  currentFeedImageBase64 = null;
  feedImageContainer.classList.remove('active');
  feedImageUpload.value = '';
});

btnPostFeed.addEventListener('click', () => {
  const text = feedText.value.trim();
  if (!text && !currentFeedImageBase64) return;
  const newPost = {
    text: text,
    image: currentFeedImageBase64,
    date: new Date().toLocaleString(),
    timestamp: Date.now()
  };
  if (db) {
    db.collection("feed").add(newPost);
  } else {
    newPost.id = 'post_' + Date.now();
    state.feed.unshift(newPost);
    localStorage.setItem('opshub_state', JSON.stringify(state));
    renderFeed();
  }
  feedText.value = '';
  currentFeedImageBase64 = null;
  feedImageContainer.classList.remove('active');
  feedImageUpload.value = '';
});

window.deleteFeedPost = (id) => {
  deleteFromDB("feed", id, "feed", renderFeed);
};

function renderFeed() {
  feedPosts.innerHTML = '';
  state.feed.forEach(post => {
    const card = document.createElement('div');
    card.className = 'post-card glass-panel';
    card.innerHTML = `
      <div class="post-header">
        <img src="profile.jpg" class="post-avatar-img" alt="BH">
        <div class="post-meta">
          <h4>Manager Billal Hossen</h4>
          <span>${post.date}</span>
        </div>
        <button class="btn btn-danger" onclick="deleteFeedPost('${post.id}')" style="padding:0.3rem 0.7rem; font-size:0.75rem; margin-left:auto;">
          <i class="ph ph-trash"></i>
        </button>
      </div>
      <div class="post-content">
        ${post.text ? `<p>${post.text}</p>` : ''}
        ${post.image ? `<img src="${post.image}" class="post-image">` : ''}
      </div>
    `;
    feedPosts.appendChild(card);
  });
}


// ================= DAILY NOTES =================
const noteFileUpload = document.getElementById('note-file-upload');
const noteFileName = document.getElementById('note-file-name');
const noteFileContainer = document.getElementById('note-file-preview-container');
const btnRemoveNoteFile = document.getElementById('remove-note-file');
const btnPostNote = document.getElementById('btn-post-note');
const noteText = document.getElementById('note-text');
const notesList = document.getElementById('notes-list');

let currentNoteFileBase64 = null;
let currentNoteFileName = null;
let currentNoteFileType = null;
let editingNoteId = null;

window.editNote = (id) => {
  if (!askCode("edit this note")) return;
  const note = state.notes.find(n => n.id === id);
  if (!note) return;
  editingNoteId = note.id;
  noteText.value = note.text || '';
  if (note.fileData) {
    currentNoteFileBase64 = note.fileData;
    currentNoteFileName = note.fileName;
    currentNoteFileType = note.fileType;
    noteFileName.innerText = currentNoteFileName || 'Attached File';
    noteFileContainer.style.display = 'flex';
  } else {
    currentNoteFileBase64 = null;
    currentNoteFileName = null;
    currentNoteFileType = null;
    noteFileContainer.style.display = 'none';
  }
  btnPostNote.innerText = "Update Note";
  // scroll to composer
  document.getElementById('view-notes').scrollTo({ top: 0, behavior: 'smooth' });
};

window.deleteNote = (id) => {
  deleteFromDB("notes", id, "notes", renderNotes);
};

noteFileUpload.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) {
    if (file.size > 800000) {
      alert("File is too large! Please select a file under 800KB.");
      noteFileUpload.value = '';
      return;
    }
    currentNoteFileName = file.name;
    currentNoteFileType = file.type;
    const reader = new FileReader();
    reader.onload = function(event) {
      currentNoteFileBase64 = event.target.result;
      noteFileName.innerText = currentNoteFileName;
      noteFileContainer.style.display = 'flex';
    };
    reader.readAsDataURL(file);
  }
});

btnRemoveNoteFile.addEventListener('click', () => {
  currentNoteFileBase64 = null;
  currentNoteFileName = null;
  currentNoteFileType = null;
  noteFileContainer.style.display = 'none';
  noteFileUpload.value = '';
});

btnPostNote.addEventListener('click', () => {
  const text = noteText.value.trim();
  if (!text && !currentNoteFileBase64) return;
  const newNote = {
    text: text,
    fileName: currentNoteFileName,
    fileType: currentNoteFileType,
    fileData: currentNoteFileBase64,
    date: new Date().toLocaleString(),
    timestamp: Date.now()
  };
  const idToSave = editingNoteId || 'note_' + Date.now();
  if (db) {
    db.collection("notes").doc(idToSave).set(newNote);
  } else {
    newNote.id = idToSave;
    if (editingNoteId) {
      const idx = state.notes.findIndex(n => n.id === editingNoteId);
      if (idx >= 0) state.notes[idx] = newNote;
    } else {
      state.notes.unshift(newNote);
    }
    localStorage.setItem('opshub_state', JSON.stringify(state));
    renderNotes();
  }
  noteText.value = '';
  currentNoteFileBase64 = null;
  currentNoteFileName = null;
  currentNoteFileType = null;
  editingNoteId = null;
  btnPostNote.innerText = "Post Note";
  noteFileContainer.style.display = 'none';
  noteFileUpload.value = '';
});

// ✅ Fixed WhatsApp sharing — includes image note and file name
window.shareToWhatsApp = (noteId) => {
  const note = state.notes.find(n => n.id === noteId);
  if (!note) return;

  let shareText = '';
  if (note.text) shareText += note.text;
  if (note.fileData && note.fileName) {
    if (note.fileData.startsWith('data:image')) {
      shareText += '\n\n📸 [Photo attached — open OpsHub to view]';
    } else {
      shareText += `\n\n📎 File attached: ${note.fileName} — open OpsHub to download`;
    }
  }
  shareText += '\n\n— Sent via OpsHub';

  const shareUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  window.open(shareUrl, '_blank');
};

function renderNotes() {
  notesList.innerHTML = '';
  state.notes.forEach(note => {
    const card = document.createElement('div');
    card.className = 'post-card glass-panel';

    let attachmentHtml = '';
    if (note.fileData) {
      if (note.fileData.startsWith('data:image')) {
        attachmentHtml = `<img src="${note.fileData}" class="post-image" style="margin-top:10px;">`;
      } else {
        attachmentHtml = `
          <div class="note-attachment">
            <i class="ph-fill ph-file"></i>
            <a href="${note.fileData}" download="${note.fileName}" class="note-attachment-link">
              ${note.fileName}
            </a>
          </div>
        `;
      }
    }

    card.innerHTML = `
      <div class="post-header">
        <img src="profile.jpg" class="post-avatar-img" alt="BH">
        <div class="post-meta">
          <h4>Manager Billal Hossen</h4>
          <span>${note.date}</span>
        </div>
      </div>
      <div class="post-content">
        ${note.text ? `<p style="white-space: pre-line;">${note.text}</p>` : ''}
        ${attachmentHtml}
      </div>
      <div style="margin-top: 1rem; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 0.8rem; display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap;">
        <div style="display:flex; gap:0.5rem;">
          <button class="btn btn-secondary" onclick="editNote('${note.id}')" style="padding:0.4rem 0.8rem; font-size:0.8rem;">
            <i class="ph ph-pencil-simple"></i> Edit
          </button>
          <button class="btn btn-danger" onclick="deleteNote('${note.id}')" style="padding:0.4rem 0.8rem; font-size:0.8rem;">
            <i class="ph ph-trash"></i> Delete
          </button>
        </div>
        <button class="btn-whatsapp" onclick="shareToWhatsApp('${note.id}')">
          <i class="ph-fill ph-whatsapp-logo" style="font-size: 1.2rem;"></i> Share to WhatsApp
        </button>
      </div>
    `;
    notesList.appendChild(card);
  });
}

// Modals close logic
document.querySelectorAll('.close-modal').forEach(btn => {
  btn.addEventListener('click', (e) => {
    e.target.closest('.modal-overlay').classList.remove('active');
  });
});

// Start App
init();
