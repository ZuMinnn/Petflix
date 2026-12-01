import React from 'react'
import './Footer.css'
import ytb_icon from '../../assets/youtube_icon.png'
import twt_icon from '../../assets/twitter_icon.png'
import ins_icon from '../../assets/instagram_icon.png'
import fb_icon from '../../assets/facebook_icon.png'

const Footer = () => {
  return (
    <div className='footer'>
      <div className="footer-icons">
        <img src= {ytb_icon} alt="" />
        <img src={twt_icon} alt="" />
        <img src={ins_icon} alt="" />
        <img src={fb_icon} alt="" />
      </div>
      <ul>
        <li>Mô tả âm thanh</li>
        <li>Trung tâm trợ giúp</li>
        <li>Thẻ quà tặng</li>
        <li>Trung tâm đa phương tiện</li>
        <li>Quan hệ với nhà đầu tư</li>
        <li>Việc làm</li>
        <li>Điều khoản sử dụng</li>
        <li>Quyền riêng tư</li>
        <li>Thông báo pháp lý</li>
        <li>Tùy chọn cookie</li>
        <li>Thông tin doanh nghiệp</li>
        <li>Liên hệ với chúng tôi</li>
      </ul>
      <p className='copyright-text'>© 2004–2026 Petflix.</p>
    </div>
  )
}

export default Footer
