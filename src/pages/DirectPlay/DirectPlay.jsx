import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './DirectPlay.css';

const DirectPlay = () => {
  const [link, setLink] = useState('');
  const navigate = useNavigate();

  const handlePlay = (e) => {
    e.preventDefault();
    if (!link) return;
    
    navigate('/watch', { 
      state: { 
        link_m3u8: link,
        title: 'Trực tiếp Link m3u8',
        episodeSlug: 'direct-play'
      } 
    });
  };

  return (
    <div className="direct-play">
      <div className="direct-play-container">
        <h1>Phát trực tiếp từ Link .m3u8</h1>
        <p>Nhập link m3u8 từ api hiện tại để phát trực tiếp</p>
        <form onSubmit={handlePlay}>
          <input 
            type="text" 
            placeholder="Nhập đường dẫn .m3u8 của bạn vào đây..." 
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
          <button type="submit">Phát ngay</button>
        </form>
      </div>
    </div>
  );
};

export default DirectPlay;
