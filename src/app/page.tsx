'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { 
  Plus, Filter, Trash2, Pin, X, ExternalLink, 
  Film, Play, BookOpen, FileText, Gamepad2, Layout, Image as ImageIcon,
  Music, CheckSquare, Square
} from 'lucide-react';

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

  // Form States
  const [editTitle, setEditTitle] = useState('');
  const [editType, setEditType] = useState('link');
  const [editUrl, setEditUrl] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editImage, setEditImage] = useState('');

  // Add Form States
  const [addType, setAddType] = useState('link');
  const [addUrl, setAddUrl] = useState('');
  const [addTitle, setAddTitle] = useState('');
  const [addContent, setAddContent] = useState('');
  const [addPrice, setAddPrice] = useState('');

  useEffect(() => { fetchItems(); }, []);

  async function fetchItems() {
    setLoading(true);
    const { data, error } = await supabase.from('items').select('*').order('pinned', { ascending: false }).order('date', { ascending: false });
    if (!error) setItems(data || []);
    setLoading(false);
  }

  const filteredItems = items.filter(i => {
    const matchesSearch = (i.title + (i.content || '')).toLowerCase().includes(searchTerm.toLowerCase());
    return (filter === 'all' || i.type === filter) && matchesSearch;
  });

  const openDetail = (item: Item) => {
    setSelectedItem(item); setEditTitle(item.title || ''); setEditType(item.type || 'link');
    setEditUrl(item.url || ''); setEditPrice(item.price || ''); setEditContent(item.content || '');
    setEditImage(item.image || ''); setEditMode(false); setDetailOpen(true);
  };

  const closeModals = () => { setDetailOpen(false); setAddOpen(false); setDeleteOpen(false); setEditMode(false); setSelectedItem(null); };

  const handleTogglePin = async () => {
    if (!selectedItem) return;
    const newPinned = !selectedItem.pinned;
    const { error } = await supabase.from('items').update({ pinned: newPinned }).eq('id', selectedItem.id);
    if (!error) { setSelectedItem({ ...selectedItem, pinned: newPinned }); fetchItems(); }
  };

  const handleSaveEdit = async () => {
    if (!selectedItem) return; setIsSaving(true);
    const updates = { title: editType === 'image' ? '' : editTitle, type: editType, url: editUrl, price: editType === 'product' ? editPrice : '', content: editContent, image: editImage };
    const { error } = await supabase.from('items').update(updates).eq('id', selectedItem.id);
    if (!error) { setSelectedItem({ ...selectedItem, ...updates }); fetchItems(); setEditMode(false); }
    setIsSaving(false);
  };

  const handleAdd = async () => {
    setIsSaving(true);
    let finalTitle = addTitle, finalImage = addUrl;
    if (['link', 'video', 'movie'].includes(addType)) {
      try { const res = await fetch(`/api/scrape?url=${encodeURIComponent(addUrl)}`); const meta = await res.json(); if (!finalTitle) finalTitle = meta.title; if (!finalImage) finalImage = meta.image; } catch (e) {}
    }
    const newItem = { title: addType === 'image' ? '' : (finalTitle || 'Untitled'), url: addUrl || '#', type: addType, image: finalImage, content: addContent, price: addType === 'product' ? addPrice : '', date: new Date().toISOString(), pinned: false };
    const { error } = await supabase.from('items').insert([newItem]);
    if (!error) { fetchItems(); setAddOpen(false); setAddTitle(''); setAddUrl(''); setAddContent(''); setAddPrice(''); setAddType('link'); }
    setIsSaving(false);
  };

  const handleDelete = async () => {
    if (!selectedItem) return;
    const { error } = await supabase.from('items').delete().eq('id', selectedItem.id);
    if (!error) { fetchItems(); closeModals(); }
  };

  const getYouTubeId = (url: string) => {
    if (!url || typeof url !== 'string') return null;
    const m = url.match(/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|&v=)([^#&?]*).*/);
    return (m && m[2].length >= 11) ? m[2] : null;
  };

  const getIcon = (type: string) => {
    const icons: any = { movie: <Film size={14}/>, video: <Play size={14} fill="currentColor"/>, book: <BookOpen size={14}/>, article: <FileText size={14}/>, game: <Gamepad2 size={14}/>, app: <Layout size={14}/>, image: <ImageIcon size={14}/>, music: <Music size={14}/> };
    return icons[type] || null;
  };

  return (
    <div className="app-wrapper">
      {/* Desktop Sidebar */}
      <nav className="sidebar">
        <div className="branding mb-auto">
          <img src="/logo.svg" alt="Logo" className="logo" onClick={() => window.location.reload()} />
        </div>
        <div className="flex flex-col gap-6 items-center">
          <button className="sidebar-icon" onClick={() => setShowFilterMenu(!showFilterMenu)}><Filter size={20} strokeWidth={2.2}/></button>
          <button className="sidebar-icon"><Trash2 size={20} strokeWidth={2.2}/></button>
        </div>
      </nav>

      {/* Main Content */}
      <div className="app-content">
        <header className="top-header">
          <div className="search-bar-wrap">
            <div className="inner">
              <input type="text" id="search-input" placeholder="Search your mind..." value={searchTerm} onChange={(e) => setSearchInput(e.target.value)} autoComplete="off" />
            </div>
          </div>
        </header>

        {showFilterMenu && (
          <div className="filter-popup hidden md:flex" style={{ left: '80px', bottom: '100px' }}>
            {['all', 'movie', 'book', 'music', 'video', 'image', 'product', 'note', 'todo'].map((t) => (
              <button key={t} className={`filter-opt ${filter === t ? 'active' : ''}`} onClick={() => { setFilter(t); setShowFilterMenu(false); }}>
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        )}

        <main className="masonry-container no-scrollbar">
          {loading ? (
            <div className="empty-state italic"><h3>Opening your mind...</h3></div>
          ) : filteredItems.length === 0 ? (
            <div className="empty-state"><h3>Your mind is empty.</h3><p>Share something to your LocalMind to see it here.</p></div>
          ) : (
            filteredItems.map((item) => {
              const vidId = getYouTubeId(item.url);
              const thumb = item.image || (vidId ? `https://img.youtube.com/vi/${vidId}/maxresdefault.jpg` : null);
              const isText = ['note', 'todo'].includes(item.type);
              
              return (
                <div key={item.id} className={`card ${item.type === 'music' ? 'is-music' : ''}`} onClick={() => openDetail(item)}>
                  {!isText && thumb && (
                    <div className="card-media">
                      <div className="badge">{getIcon(item.type)}</div>
                      {item.pinned && <div className="badge pin-badge"><Pin size={12} fill="currentColor"/></div>}
                      <img src={thumb} className="card-img" style={item.isVertical ? {aspectRatio: '9/16', objectFit:'cover'} : item.type === 'movie' ? {aspectRatio:'2/3', objectFit:'cover'} : {}} loading="lazy" />
                    </div>
                  )}
                  {isText ? (
                    <div className="bg-white p-6 rounded-[22px] border border-black/[0.03] shadow-sm">
                      <div className="flex justify-between items-start mb-2">
                        <h3 className="card-title !p-0">{item.title || (item.type === 'note' ? 'Note' : 'Todo')}</h3>
                        {item.pinned && <span className="text-[10px]">★</span>}
                      </div>
                      <p className="card-text-preview">{item.content}</p>
                    </div>
                  ) : (
                    item.title && item.type !== 'image' && (
                      <div className="flex justify-between items-start px-1">
                        <h3 className="card-title">{item.title}</h3>
                        {item.pinned && <span className="text-[10px]">★</span>}
                      </div>
                    )
                  )}
                </div>
              );
            })
          )}
        </main>
      </div>

      {/* Mobile Navigation */}
      <nav className="mobile-nav md:hidden">
        <button className="sidebar-icon" onClick={() => window.location.reload()}><Layout size={24}/></button>
        <button className="bg-black text-white w-14 h-14 rounded-2xl flex items-center justify-center shadow-xl -mt-10 border-4 border-[#FAFAFA]" onClick={() => setAddOpen(true)}><Plus size={32}/></button>
        <button className="sidebar-icon" onClick={() => setShowFilterMenu(!showFilterMenu)}><Filter size={24}/></button>
      </nav>

      {/* Detail Modal */}
      {isDetailOpen && selectedItem && (
        <div className="modal-overlay" onClick={(e) => { if(e.target === e.currentTarget) closeModals(); }}>
          <div className={`modal-content detail-card ${(selectedItem.type === 'video' && !selectedItem.isVertical) ? 'layout-column' : 'layout-row'}`}>
            <button className="close-modal" onClick={closeModals}><X size={20}/></button>
            <div className="detail-media">
              {getYouTubeId(selectedItem.url) ? (
                <div className="yt-cover" style={{ backgroundImage: `url(${selectedItem.image || `https://img.youtube.com/vi/${getYouTubeId(selectedItem.url)}/maxresdefault.jpg`})` }}>
                  <div className="w-16 h-16 bg-black/80 rounded-full flex items-center justify-center"><Play size={24} fill="white" className="text-white ml-1"/></div>
                  <a href={`https://www.youtube.com/watch?v=${getYouTubeId(selectedItem.url)}`} target="_blank" className="action-btn !bg-red-600 !text-white !rounded-full !px-8 !py-3 absolute bottom-8 font-bold shadow-xl" onClick={(e) => e.stopPropagation()}>Watch on YouTube</a>
                </div>
              ) : selectedItem.videoData || (selectedItem.url && selectedItem.url.match(/\.(mp4|webm|ogg)$/i)) ? (
                <video src={selectedItem.videoData || selectedItem.url} controls autoPlay loop muted />
              ) : selectedItem.image ? ( <img src={selectedItem.image} alt="Media" /> ) : <div className="text-white/20"><Layout size={64}/></div>}
            </div>
            <div className="detail-sidebar italic">
              {!isEditMode ? (
                <>
                  <div className="mb-6"><span className="px-3 py-1 bg-black text-white rounded-full text-[10px] font-bold uppercase tracking-widest">{selectedItem.type}</span></div>
                  <h2 className="font-serif text-4xl mb-4 not-italic leading-tight">{selectedItem.title || 'Untitled'}</h2>
                  {selectedItem.price && <div className="price-display not-italic">{selectedItem.price}</div>}
                  {['note','todo'].includes(selectedItem.type) && <div className="note-text not-italic mb-8">{selectedItem.content}</div>}
                  <p className="text-[11px] text-gray-400 mt-auto uppercase tracking-widest not-italic">Saved on {new Date(selectedItem.date).toLocaleDateString()}</p>
                  <div className="flex flex-col gap-3 mt-6 not-italic">
                    <div className="flex gap-3">
                      {selectedItem.url && selectedItem.url !== '#' && <a href={selectedItem.url} target="_blank" className="action-btn btn-black flex-1">Open</a>}
                      <button className={`action-btn ${selectedItem.pinned ? 'btn-black' : ''}`} onClick={handleTogglePin}>{selectedItem.pinned ? 'Unpin' : 'Pin'}</button>
                      <button className="action-btn" onClick={() => setEditMode(true)}>Edit</button>
                    </div>
                    <button className="action-btn btn-danger w-full" onClick={() => setDeleteOpen(true)}>Delete</button>
                  </div>
                </>
              ) : (
                <div className="flex flex-col h-full gap-4 not-italic">
                  <select className="form-input" value={editType} onChange={e => setEditType(e.target.value)}>{['link', 'note', 'todo', 'product', 'movie', 'book', 'video', 'music', 'image'].map(t => ( <option key={t} value={t}>{t.toUpperCase()}</option> ))}</select>
                  <input className="form-input" placeholder="Title" value={editTitle} onChange={e => setEditTitle(e.target.value)} />
                  <input className="form-input" placeholder="Source URL" value={editUrl} onChange={e => setEditUrl(e.target.value)} />
                  {editType === 'product' && <input className="form-input" placeholder="Price" value={editPrice} onChange={e => setEditPrice(e.target.value)} />}
                  {['note','todo'].includes(editType) && <textarea className="form-input flex-1 min-h-[200px]" placeholder="Content..." value={editContent} onChange={e => setEditContent(e.target.value)} />}
                  <input className="form-input" placeholder="Image URL" value={editImage} onChange={e => setEditImage(e.target.value)} />
                  <div className="flex gap-3 mt-auto pt-6 border-t"><button className="action-btn flex-1" onClick={() => setEditMode(false)}>Cancel</button><button className="action-btn btn-black flex-1" onClick={handleSaveEdit} disabled={isSaving}>{isSaving ? 'Saving...' : 'Save'}</button></div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Modal */}
      {isAddOpen && (
        <div className="modal-overlay" onClick={(e) => { if(e.target === e.currentTarget) closeModals(); }}>
          <div className="modal-content p-8 w-full max-w-[400px] mx-4">
            <h3 className="font-serif text-3xl mb-8">Add to Mind</h3>
            <div className="flex flex-col gap-4">
              <select className="form-input" value={addType} onChange={e => setAddType(e.target.value)}>
                <option value="link">LINK</option><option value="note">NOTE</option><option value="todo">TODO</option><option value="product">PRODUCT</option><option value="image">IMAGE</option><option value="video">VIDEO</option>
              </select>
              {!['note','todo','image'].includes(addType) && <input className="form-input" placeholder="Paste URL here..." value={addUrl} onChange={e => setAddUrl(e.target.value)} />}
              {['note','todo'].includes(addType) && <textarea className="form-input h-40" placeholder="Write something..." value={addContent} onChange={e => setAddContent(e.target.value)} />}
              <input className="form-input" placeholder="Title (Optional)" value={addTitle} onChange={e => setAddTitle(e.target.value)} />
              {addType === 'product' && <input className="form-input" placeholder="Price" value={addPrice} onChange={e => setAddPrice(e.target.value)} />}
              <div className="flex gap-3 mt-4"><button className="action-btn flex-1" onClick={closeModals}>Cancel</button><button className="action-btn btn-black flex-1" onClick={handleAdd} disabled={isSaving}>{isSaving ? 'Adding...' : 'Add'}</button></div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {isDeleteOpen && (
        <div className="modal-overlay" onClick={(e) => { if(e.target === e.currentTarget) closeModals(); }}>
          <div className="modal-content p-8 w-[320px] text-center">
            <h3 className="font-serif text-2xl mb-2">Forget this?</h3>
            <div className="flex gap-3 mt-8"><button className="action-btn flex-1" onClick={() => setDeleteOpen(false)}>Keep</button><button className="action-btn btn-danger flex-1" onClick={handleDelete}>Forget</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
