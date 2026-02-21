'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { 
  Search, Plus, Filter, Trash2, Pin, X, ExternalLink, 
  Film, Play, BookOpen, FileText, Gamepad2, Layout, Image as ImageIcon,
  Music, CheckSquare, Square
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Item {
  id: string;
  title: string;
  url: string;
  type: string;
  image: string;
  videoData: string;
  content: string;
  price: string;
  date: string;
  pinned: boolean;
  isVertical: boolean;
  user_id?: string;
}

export default function Dashboard() {
  const [items, setItems] = useState<Item[]>([]);
  const [searchTerm, setSearchInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [isDetailOpen, setDetailOpen] = useState(false);
  const [isEditMode, setEditMode] = useState(false);
  const [isAddOpen, setAddOpen] = useState(false);
  const [isDeleteOpen, setDeleteOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [editTitle, setEditTitle] = useState('');
  const [editType, setEditType] = useState('link');
  const [editUrl, setEditUrl] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editImage, setEditImage] = useState('');

  const [addType, setAddType] = useState('link');
  const [addUrl, setAddUrl] = useState('');
  const [addTitle, setAddTitle] = useState('');
  const [addContent, setAddContent] = useState('');
  const [addPrice, setAddPrice] = useState('');
  
  const [isDragOver, setIsDragOver] = useState(false);
  const [isTrashOver, setIsTrashOver] = useState(false);

  useEffect(() => {
    fetchItems();
  }, []);

  async function fetchItems() {
    setLoading(true);
    const { data, error } = await supabase
      .from('items')
      .select('*')
      .order('pinned', { ascending: false })
      .order('date', { ascending: false });

    if (error) console.error('Error fetching items:', error);
    else setItems(data || []);
    setLoading(false);
  }

  const filteredItems = items.filter(item => {
    const matchesSearch = (item.title + (item.content || '')).toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filter === 'all' || item.type === filter;
    return matchesSearch && matchesFilter;
  });

  const openDetail = (item: Item) => {
    setSelectedItem(item);
    setEditTitle(item.title || '');
    setEditType(item.type || 'link');
    setEditUrl(item.url || '');
    setEditPrice(item.price || '');
    setEditContent(item.content || '');
    setEditImage(item.image || '');
    setEditMode(false);
    setDetailOpen(true);
  };

  const closeModals = () => {
    setDetailOpen(false);
    setAddOpen(false);
    setDeleteOpen(false);
    setEditMode(false);
    setSelectedItem(null);
  };

  // --- Helper Functions ---

  const toBase64 = (file: File): Promise<string> => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = error => reject(error);
  });

  const captureVideoMetadata = (file: File): Promise<{ thumbnail: string, isVertical: boolean }> => {
    return new Promise((resolve) => {
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.muted = true;
        const url = URL.createObjectURL(file);
        video.src = url;
        const timeout = setTimeout(() => { URL.revokeObjectURL(url); resolve({ thumbnail: '', isVertical: false }); }, 3000);
        video.onloadedmetadata = () => {
            const isVertical = video.videoHeight > video.videoWidth;
            video.currentTime = Math.min(video.duration / 2, 1);
            video.onseeked = () => {
                clearTimeout(timeout);
                const canvas = document.createElement('canvas');
                const scale = 400 / Math.max(video.videoWidth, video.videoHeight);
                canvas.width = video.videoWidth * scale; canvas.height = video.videoHeight * scale;
                const ctx = canvas.getContext('2d'); ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
                const thumbnail = canvas.toDataURL('image/jpeg', 0.7); URL.revokeObjectURL(url); resolve({ thumbnail, isVertical });
            };
        };
        video.onerror = () => { clearTimeout(timeout); URL.revokeObjectURL(url); resolve({ thumbnail: '', isVertical: false }); };
    });
  };

  // --- Database Mutators ---

  const saveNewItem = async (data: Partial<Item>) => {
    const newItem = {
      title: data.type === 'image' ? '' : (data.title || ''),
      url: data.url || '#',
      type: data.type || 'link',
      image: data.image || '',
      videoData: data.videoData || '',
      isVertical: data.isVertical || false,
      content: data.content || '',
      price: data.price || '',
      date: new Date().toISOString(),
      pinned: false
    };
    const { error } = await supabase.from('items').insert([newItem]);
    if (!error) fetchItems();
  };

  const handleTogglePin = async () => {
    if (!selectedItem) return;
    const newPinned = !selectedItem.pinned;
    const { error } = await supabase.from('items').update({ pinned: newPinned }).eq('id', selectedItem.id);
    if (!error) { setSelectedItem({ ...selectedItem, pinned: newPinned }); fetchItems(); }
  };

  const handleSaveEdit = async () => {
    if (!selectedItem) return;
    setIsSaving(true);
    const updates = { title: editType === 'image' ? '' : editTitle, type: editType, url: editUrl, price: editType === 'product' ? editPrice : '', content: editContent, image: editImage };
    const { error } = await supabase.from('items').update(updates).eq('id', selectedItem.id);
    if (!error) { setSelectedItem({ ...selectedItem, ...updates }); fetchItems(); setEditMode(false); }
    setIsSaving(false);
  };

  const handleDelete = async () => {
    if (!selectedItem) return;
    const { error } = await supabase.from('items').delete().eq('id', selectedItem.id);
    if (!error) { fetchItems(); closeModals(); }
  };

  const handleAdd = async () => {
    setIsSaving(true);
    const fileInput = document.getElementById('add-file') as HTMLInputElement;
    const videoInput = document.getElementById('add-video-file') as HTMLInputElement;
    
    let finalImage = addUrl;
    let videoData = '';
    let isVertical = false;

    if (addType === 'image' && fileInput?.files?.[0]) {
      finalImage = await toBase64(fileInput.files[0]);
    } else if (addType === 'video' && videoInput?.files?.[0]) {
      const meta = await captureVideoMetadata(videoInput.files[0]);
      finalImage = meta.thumbnail;
      isVertical = meta.isVertical;
      videoData = await toBase64(videoInput.files[0]);
    }

    await saveNewItem({ type: addType, title: addTitle, url: addUrl, content: addContent, price: addPrice, image: finalImage, videoData, isVertical });
    setIsSaving(false);
    setAddOpen(false);
    setAddTitle(''); setAddUrl(''); setAddContent(''); setAddPrice(''); setAddType('link');
  };

  const toggleTodoItem = async (index: number) => {
    if (!selectedItem || selectedItem.type !== 'todo') return;
    const lines = selectedItem.content.split('\n');
    let line = lines[index];
    if (line.includes('[x]')) lines[index] = line.replace('[x]', '[ ]');
    else if (line.includes('[ ]')) lines[index] = line.replace('[ ]', '[x]');
    else lines[index] = '[x] ' + line;
    const newContent = lines.join('\n');
    const { error } = await supabase.from('items').update({ content: newContent }).eq('id', selectedItem.id);
    if (!error) { setSelectedItem({ ...selectedItem, content: newContent }); setItems(items.map(i => i.id === selectedItem.id ? { ...i, content: newContent } : i)); }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const dt = e.dataTransfer;
    
    if (dt.files && dt.files.length > 0) {
      for (let file of Array.from(dt.files)) {
        const type = file.type.startsWith('video/') ? 'video' : (file.type.startsWith('image/') ? 'image' : null);
        if (!type) continue;
        let data: Partial<Item> = { type, title: file.name };
        if (type === 'video') {
          const meta = await captureVideoMetadata(file);
          data.image = meta.thumbnail; data.isVertical = meta.isVertical;
        }
        const base64 = await toBase64(file);
        if (type === 'video') data.videoData = base64; else data.image = base64;
        await saveNewItem(data);
      }
    } else {
      const url = dt.getData('URL') || dt.getData('text/uri-list');
      const text = dt.getData('text/plain');
      if (url) {
        if (url.match(/\.(jpeg|jpg|gif|png|webp)$/i)) await saveNewItem({ type: 'image', image: url, url: url });
        else if (url.match(/\.(mp4|webm|ogg)$/i)) await saveNewItem({ type: 'video', url: url });
        else await saveNewItem({ type: 'link', url: url });
      } else if (text) {
        await saveNewItem({ type: 'note', content: text });
      }
    }
  };

  // --- UI Helpers ---

  const getIcon = (type: string) => {
    switch(type) {
      case 'movie': return <Film size={14} />;
      case 'video': return <Play size={14} fill="currentColor" />;
      case 'book': return <BookOpen size={14} />;
      case 'article': return <FileText size={14} />;
      case 'game': return <Gamepad2 size={14} />;
      case 'app': return <Layout size={14} />;
      case 'image': return <ImageIcon size={14} />;
      case 'music': return <Music size={14} />;
      default: return null;
    }
  };

  const getYouTubeId = (url: string) => {
    if (!url || typeof url !== 'string') return null;
    const m = url.match(/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|&v=)([^#&?]*).*/);
    return (m && m[2].length >= 11) ? m[2] : null;
  };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <nav className="sidebar">
        <div className="branding mb-auto">
          <img src="/logo.svg" alt="LocalMind" className="logo" onClick={() => window.location.reload()} />
        </div>
        <div className="sidebar-bottom">
          {showFilterMenu && (
            <div className="filter-popup">
              {['all', 'movie', 'book', 'music', 'video', 'image', 'product', 'note', 'todo'].map((t) => (
                <button key={t} className={cn("filter-opt", filter === t && "active")} onClick={() => { setFilter(t); setShowFilterMenu(false); }}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
          )}
          <button className={cn("sidebar-icon", showFilterMenu && "text-black bg-gray-100")} onClick={() => setShowFilterMenu(!showFilterMenu)} title="Filter View">
            <Filter size={20} strokeWidth={2.2} />
          </button>
          <button 
            className={cn("sidebar-icon trash-bin", isTrashOver && "drag-over")} 
            onDragOver={(e) => { e.preventDefault(); setIsTrashOver(true); }} 
            onDragLeave={() => setIsTrashOver(false)} 
            onDrop={async (e) => {
              e.preventDefault(); setIsTrashOver(false);
              const id = e.dataTransfer.getData('text/plain');
              if (id) { await supabase.from('items').delete().eq('id', id); fetchItems(); }
            }}
            title="Drag here to delete"
          >
            <Trash2 size={20} strokeWidth={2.2} />
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <div 
        className={cn("app-content", isDragOver && "drag-over")}
        onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
      >
        <header className="top-header">
          <div className="search-bar-wrap">
            <div className="inner">
              <input type="text" id="search-input" placeholder="Search your mind..." value={searchTerm} onChange={(e) => setSearchInput(e.target.value)} autoComplete="off" />
            </div>
          </div>
        </header>

        <main className="masonry-container">
          {loading ? ( <div className="empty-state"><h3>Opening your mind...</h3></div>
          ) : filteredItems.length === 0 ? ( <div className="empty-state"><h3>Your mind is empty.</h3><p>Share pages or click + to add your very first memory.</p></div>
          ) : (
            filteredItems.map((item) => {
              const isNote = item.type === 'note', isTodo = item.type === 'todo', isMusic = item.type === 'music';
              const vidId = getYouTubeId(item.url);
              const thumb = item.image || (vidId ? `https://img.youtube.com/vi/${vidId}/maxresdefault.jpg` : null);
              return (
                <div key={item.id} className={cn("card", isNote && "is-note", isTodo && "is-todo", isMusic && "is-music")} onClick={() => openDetail(item)} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', item.id)}>
                  {!isNote && !isTodo && thumb && (
                    <div className="card-media group relative">
                      <div className="card-badges">
                        {item.pinned && <span className="badge pin-badge"><Pin size={12} fill="currentColor" /></span>}
                        {item.price ? <span className="badge price-badge">{item.price}</span> : (item.type !== 'music' && getIcon(item.type) && <span className="badge">{getIcon(item.type)}</span>)}
                      </div>
                      <img src={thumb} className="card-img" style={item.isVertical ? { aspectRatio: '9/16', objectFit: 'cover' } : item.type === 'movie' ? { aspectRatio: '2/3', objectFit: 'cover' } : {}} loading="lazy" />
                      {item.type === 'video' && item.videoData && (
                        <video className="hover-video hidden group-hover:block" src={item.videoData} muted loop playsInline />
                      )}
                    </div>
                  )}
                  {isNote || isTodo ? (
                    <div className="bg-white p-6 rounded-[18px] border border-black/5 shadow-sm">
                      <div className="flex justify-between items-start mb-3">
                        <h3 className="font-serif text-[20px] leading-tight">{item.title || (isNote ? 'Note' : 'Todo')}</h3>
                        {item.pinned && <span className="text-black text-xs">★</span>}
                      </div>
                      {isNote ? <p className="text-sm text-gray-600 line-clamp-6 leading-relaxed">{item.content}</p> : (
                        <div className="space-y-1">
                          {item.content.split('\n').slice(0, 5).map((l, idx) => {
                            const checked = l.trim().startsWith('[x]'), text = l.replace('[x]', '').replace('[ ]', '').trim();
                            return text ? ( <div key={idx} className={cn("todo-item", checked && "done")}>{checked ? <CheckSquare size={12} /> : <Square size={12} />}<span className="truncate">{text}</span></div> ) : null;
                          })}
                        </div>
                      )}
                    </div>
                  ) : ( item.title && item.type !== 'image' && ( <div className="flex justify-between items-start px-1"><h3 className="card-title">{item.title}</h3>{item.pinned && <span className="text-black text-xs">★</span>}</div> ) )}
                </div>
              );
            })
          )}
        </main>
      </div>

      <button className="fab-add" onClick={() => setAddOpen(true)}><Plus size={28} /></button>

      {/* Detail Modal */}
      {isDetailOpen && selectedItem && (
        <div className="modal-overlay" onClick={(e) => { if(e.target === e.currentTarget) closeModals(); }}>
          <div className={cn("modal-content detail-card", (selectedItem.type === 'video' && !selectedItem.isVertical) ? "layout-column" : "layout-row")}>
            <button className="close-modal" onClick={closeModals}><X size={20} /></button>
            <div className="detail-media">
              {getYouTubeId(selectedItem.url) ? (
                <div className="yt-cover" style={{ backgroundImage: `url(${selectedItem.image || `https://img.youtube.com/vi/${getYouTubeId(selectedItem.url)}/maxresdefault.jpg`})`, backgroundSize: 'cover' }}>
                  <div className="w-16 h-16 bg-black/80 rounded-full flex items-center justify-center"><Play size={24} fill="white" className="text-white ml-1" /></div>
                  <a href={`https://www.youtube.com/watch?v=${getYouTubeId(selectedItem.url)}`} target="_blank" className="action-btn !bg-red-600 !text-white !rounded-full !px-6 absolute bottom-8 hover:scale-105" onClick={(e) => e.stopPropagation()}>Watch on YouTube</a>
                </div>
              ) : selectedItem.videoData || (selectedItem.url && selectedItem.url.match(/\.(mp4|webm|ogg)$/i)) ? (
                <video src={selectedItem.videoData || selectedItem.url} controls autoPlay loop muted />
              ) : selectedItem.image ? ( <img src={selectedItem.image} alt={selectedItem.title} /> ) : null}
            </div>
            <div className="detail-sidebar">
              {!isEditMode ? (
                <>
                  <div className="detail-meta"><span className="badge !static uppercase text-[10px] font-bold tracking-wider">{selectedItem.type}</span></div>
                  <h2 id="detail-title">{selectedItem.title || (selectedItem.type === 'note' ? 'Note' : selectedItem.type === 'todo' ? 'Todo' : 'Untitled')}</h2>
                  {selectedItem.price && <div className="price-display">{selectedItem.price}</div>}
                  {(selectedItem.type === 'note' || selectedItem.type === 'todo') && (
                    <div className="note-text mt-4">{selectedItem.type === 'todo' ? ( <div className="space-y-3">{selectedItem.content.split('\n').map((line, idx) => { const checked = line.trim().startsWith('[x]'), text = line.replace('[x]', '').replace('[ ]', '').trim(); if (!text && !checked && line.trim() === "") return null; return ( <div key={idx} className={cn("todo-item !text-base", checked && "done")}><input type="checkbox" checked={checked} onChange={() => toggleTodoItem(idx)} className="w-4 h-4 cursor-pointer accent-black" /><span>{text || "(Empty item)"}</span></div> ); })}</div> ) : selectedItem.content}</div>
                  )}
                  <p id="detail-date" className="mt-auto">Saved on {new Date(selectedItem.date).toLocaleDateString()}</p>
                  <div className="detail-actions">
                    <div className="flex gap-2.5">{selectedItem.url && selectedItem.url !== '#' && ( <a href={selectedItem.url} target="_blank" className="action-btn btn-black">Open <ExternalLink size={14} className="ml-2" /></a> )}<button className={cn("action-btn", selectedItem.pinned && "btn-black")} onClick={handleTogglePin}>{selectedItem.pinned ? 'Unpin' : 'Pin to Top'}</button><button className="action-btn" onClick={() => setEditMode(true)}>Edit</button></div>
                    <button className="action-btn btn-danger w-full mt-2.5" onClick={() => setDeleteOpen(true)}>Delete</button>
                  </div>
                </>
              ) : (
                <div className="flex flex-col h-full">
                  <select className="edit-field" value={editType} onChange={(e) => setEditType(e.target.value)}>{['link', 'note', 'todo', 'product', 'movie', 'book', 'video', 'music', 'image'].map(t => ( <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option> ))}</select>
                  <input className="edit-field" placeholder="Title" value={editTitle} onChange={e => setEditTitle(e.target.value)} />
                  <input className="edit-field" placeholder="Source URL" value={editUrl} onChange={e => setEditUrl(e.target.value)} />
                  {editType === 'product' && <input className="edit-field" placeholder="Price" value={editPrice} onChange={e => setEditPrice(e.target.value)} />}
                  {(editType === 'note' || editType === 'todo') && ( <textarea className="edit-field flex-1" placeholder="Content..." value={editContent} onChange={e => setEditContent(e.target.value)} /> )}
                  <input className="edit-field" placeholder="Image URL" value={editImage} onChange={e => setEditImage(e.target.value)} />
                  <div className="flex gap-2.5 mt-auto pt-4 border-t border-gray-100"><button className="action-btn" onClick={() => setEditMode(false)}>Cancel</button><button className="action-btn btn-black" onClick={handleSaveEdit} disabled={isSaving}>{isSaving ? 'Saving...' : 'Save Changes'}</button></div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Modal */}
      {isAddOpen && (
        <div className="modal-overlay" onClick={(e) => { if(e.target === e.currentTarget) closeModals(); }}>
          <div className="modal-content p-8 w-[400px]">
            <h3 className="font-serif text-2xl mb-6">Add to Mind</h3>
            <select className="form-input" value={addType} onChange={e => setAddType(e.target.value)}>
              <option value="link">Link</option><option value="note">Note</option><option value="todo">Todo</option><option value="product">Product</option><option value="image">Image</option><option value="video">Video</option>
            </select>
            {addType !== 'note' && addType !== 'todo' && addType !== 'image' && addType !== 'video' && ( <input className="form-input" placeholder="URL" value={addUrl} onChange={e => setAddUrl(e.target.value)} /> )}
            {addType === 'image' && <input id="add-file" type="file" className="form-input" accept="image/*" />}
            {addType === 'video' && <input id="add-video-file" type="file" className="form-input" accept="video/*" />}
            {(addType === 'note' || addType === 'todo') && ( <textarea className="form-input h-32" placeholder="Content..." value={addContent} onChange={e => setAddContent(e.target.value)} /> )}
            <input className="form-input" placeholder="Title (Optional)" value={addTitle} onChange={e => setAddTitle(e.target.value)} />
            {addType === 'product' && ( <input className="form-input" placeholder="Price" value={addPrice} onChange={e => setAddPrice(e.target.value)} /> )}
            <div className="flex gap-3 mt-4"><button className="action-btn" onClick={closeModals}>Cancel</button><button className="action-btn btn-black" onClick={handleAdd} disabled={isSaving}>{isSaving ? 'Adding...' : 'Add Item'}</button></div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {isDeleteOpen && (
        <div className="modal-overlay" onClick={(e) => { if(e.target === e.currentTarget) closeModals(); }}>
          <div className="modal-content p-8 w-[320px] text-center">
            <h3 className="font-serif text-xl mb-3">Forget this?</h3>
            <p className="text-sm text-gray-500 mb-6">This cannot be undone.</p>
            <div className="flex gap-3"><button className="action-btn" onClick={() => setDeleteOpen(false)}>Keep</button><button className="action-btn btn-danger" onClick={handleDelete}>Forget</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
