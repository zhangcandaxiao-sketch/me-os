// Cards renderer for me-os dashboard

const ICONS = {
  context: '👤',
  instructions: '⚙️',
  memory: '🧠',
  routines: '⏰',
};

async function renderAllCards() {
  const grid = document.getElementById('card-grid');
  grid.innerHTML = '';

  await renderCapabilityCard(grid);
  await renderContextCard(grid);
  await renderMemoryCard(grid);
  await renderRoutinesCard(grid);
  await renderInstructionsCard(grid);
}

// ─── Capability Card ─────────────────────────────────────
async function renderCapabilityCard(grid) {
  const card = makeCard('能力中心', '💠');
  const body = card.querySelector('.card-body');
  card.dataset.category = 'capability';
  grid.appendChild(card);

  try {
    const data = await mcpApi.list();
    const lines = data.output.split('\n').filter(l => l.trim());
    const items = lines.map(line => {
      const name = line.split(':')[0].trim();
      const online = line.includes('✓');
      return { name, online };
    });

    if (items.length === 0) {
      body.innerHTML = '<div style="color:var(--text-dim);font-size:13px">暂无 MCP 服务</div>';
    } else {
      const ul = document.createElement('ul');
      ul.className = 'file-list';
      items.forEach(item => {
        const li = document.createElement('li');
        li.className = 'cap-item';
        li.innerHTML = `
          <div style="display:flex;flex-direction:column;gap:2px">
            <div class="cap-item-name">${item.name}</div>
            <div class="cap-item-type mcp">MCP</div>
          </div>
          <div class="${item.online ? 'cap-enabled' : 'cap-disabled'}"></div>
        `;
        ul.appendChild(li);
      });
      body.appendChild(ul);
    }
  } catch (e) {
    body.innerHTML = `<div style="color:var(--red);font-size:12px">读取失败: ${e.message}</div>`;
  }

  const footer = document.createElement('div');
  footer.style.cssText = 'padding:8px 16px;border-top:1px solid var(--border);display:flex;gap:8px;';
  footer.innerHTML = `
    <button class="btn-icon" id="add-mcp-btn" title="添加 MCP">➕</button>
    <button class="btn-icon" id="refresh-cap-btn" title="刷新">🔄</button>
  `;
  body.appendChild(footer);

  footer.querySelector('#refresh-cap-btn').onclick = () => renderAllCards();
  footer.querySelector('#add-mcp-btn').onclick = async () => {
    const name = prompt('MCP 名称:');
    if (!name) return;
    const command = prompt('命令 (如 uvx blender-mcp):');
    if (!command) return;
    try {
      await mcpApi.add(name, command);
      await renderAllCards();
    } catch (e) {
      alert('添加失败: ' + e.message);
    }
  };
}

// ─── File Category Card ───────────────────────────────────
async function renderFileCategoryCard(grid, category, label, icon) {
  const card = makeCard(label, icon);
  const body = card.querySelector('.card-body');
  body.innerHTML = '<div style="color:var(--text-dim);font-size:13px">加载中...</div>';
  card.dataset.category = category;
  grid.appendChild(card);

  try {
    const { files } = await fileApi.list(category);
    body.innerHTML = '';

    if (files.length === 0) {
      body.innerHTML = '<div style="color:var(--text-dim);font-size:13px">无文件</div>';
      return;
    }

    const ul = document.createElement('ul');
    ul.className = 'file-list';
    files.forEach(f => {
      const li = document.createElement('li');
      li.className = 'file-item';
      li.innerHTML = `
        <span class="file-item-name">${f.name}</span>
        <span class="file-item-date">${formatDate(f.mtime)}</span>
      `;
      li.onclick = async () => {
        const { content } = await fileApi.read(category, f.name);
        window.openModal(f.name, content, async (newContent) => {
          await fileApi.write(category, f.name, newContent);
          renderAllCards();
        });
      };
      ul.appendChild(li);
    });
    body.appendChild(ul);
  } catch (e) {
    body.innerHTML = `<div style="color:var(--red);font-size:12px">${e.message}</div>`;
  }
}

function renderContextCard(grid) { renderFileCategoryCard(grid, 'context', '用户上下文', '👤'); }
function renderMemoryCard(grid) { renderFileCategoryCard(grid, 'memory', '记忆系统', '🧠'); }
function renderRoutinesCard(grid) { renderFileCategoryCard(grid, 'routines', '自动化流程', '⏰'); }

async function renderInstructionsCard(grid) {
  const card = makeCard('AI 指令配置', '⚙️');
  const body = card.querySelector('.card-body');
  body.innerHTML = '<div style="color:var(--text-dim);font-size:13px">加载中...</div>';
  card.dataset.category = 'instructions';
  grid.appendChild(card);

  try {
    const { files } = await fileApi.list('instructions');
    body.innerHTML = '';

    const ul = document.createElement('ul');
    ul.className = 'file-list';
    files.filter(f => f.name !== 'CLAUDE.md').forEach(f => {
      const li = document.createElement('li');
      li.className = 'file-item';
      li.innerHTML = `<span class="file-item-name">${f.name}</span>`;
      li.onclick = async () => {
        const { content } = await fileApi.read('instructions', f.name);
        window.openModal(f.name, content, async (newContent) => {
          await fileApi.write('instructions', f.name, newContent);
          renderAllCards();
        });
      };
      ul.appendChild(li);
    });
    if (ul.children.length === 0) {
      body.innerHTML = '<div style="color:var(--text-dim);font-size:13px">无文件</div>';
    } else {
      body.appendChild(ul);
    }
  } catch (e) {
    body.innerHTML = `<div style="color:var(--red);font-size:12px">${e.message}</div>`;
  }
}

// ─── Utilities ───────────────────────────────────────────
function makeCard(title, icon) {
  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = `
    <div class="card-header">
      <span class="card-title">
        <span class="card-title-icon">${icon}</span>
        ${title}
      </span>
    </div>
    <div class="card-body"></div>
  `;
  return card;
}

function formatDate(iso) {
  const d = new Date(iso);
  return `${d.getMonth()+1}/${d.getDate()} ${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}`;
}

window.renderAllCards = renderAllCards;