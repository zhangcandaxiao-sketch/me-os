// me-os dashboard main entry

let modalSaveCallback = null;

function openModal(title, content, onSave) {
  const modal = document.getElementById('edit-modal');
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-editor').value = content;
  modalSaveCallback = onSave;
  modal.classList.remove('hidden');
  document.getElementById('modal-editor').focus();
}

document.getElementById('modal-save').onclick = async () => {
  if (!modalSaveCallback) return;
  const newContent = document.getElementById('modal-editor').value;
  try {
    await modalSaveCallback(newContent);
    document.getElementById('edit-modal').classList.add('hidden');
    modalSaveCallback = null;
  } catch (e) {
    alert('保存失败: ' + e.message);
  }
};

document.getElementById('modal-cancel').onclick = () => {
  document.getElementById('edit-modal').classList.add('hidden');
  modalSaveCallback = null;
};

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    document.getElementById('edit-modal').classList.add('hidden');
    modalSaveCallback = null;
  }
});

// Expose openModal globally BEFORE cards.js runs
window.openModal = openModal;

// Init on load
window.addEventListener('DOMContentLoaded', () => {
  window.renderAllCards();
  window.initTerminal();
});