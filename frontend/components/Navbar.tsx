"use client";

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Menu, RefreshCw, User, LogOut, ChevronDown } from 'lucide-react';
import SideDrawer from './SideDrawer';
import { TOOLS_DATA } from '../constants/tools';
import { useAuth } from '../contexts/AuthContext';

export default function Navbar() {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState<'Convert' | 'Compress' | 'Tools' | null>(null);
  const { user, logout, isAuthenticated } = useAuth();
  const router = useRouter();

  const handleLogout = () => {
    logout();
  };

  return (
    <>
      <nav className="navbar animate-fadeInDown">
        <div className="navbar-left">
          <button
            className="menu-btn btn-magnetic"
            style={{ 
              background: 'var(--bg-secondary)', 
              border: '1px solid var(--border-glass)', 
              borderRadius: '8px',
              padding: '0.4rem',
              cursor: 'pointer', 
              display: 'flex', 
              alignItems: 'center',
              color: 'var(--text-main)',
              transition: 'background 0.2s'
            }}
            onClick={() => setIsDrawerOpen(true)}
          >
            <Menu size={20} />
          </button>
          <Link href="/" className="logo-container btn-magnetic">
            <div className="logo-icon">
              <RefreshCw size={20} />
            </div>
            <span>PrismConvert</span>
          </Link>
          <div className="navbar-left-tools">
            {(['Convert', 'Compress', 'Tools'] as const).map((section) => (
              <div
                key={section}
                className="nav-mega"
                onMouseEnter={() => setActiveMenu(section)}
                onMouseLeave={() => setActiveMenu(null)}
              >
                <button className="nav-mega-trigger">
                  {section} <ChevronDown size={15} />
                </button>
                {activeMenu === section && (
                  <div className="nav-mega-panel">
                    {TOOLS_DATA[section].map((category) => (
                      <div key={category.name} className="nav-mega-col">
                        <h4>{category.name}</h4>
                        <div>
                          {category.items.slice(0, 8).map((tool) => (
                            <button
                              key={tool.id}
                              className="nav-mega-link"
                              onClick={() => {
                                if (tool.id === 'pdf-editor') {
                                  router.push('/pdf-editor');
                                } else {
                                  router.push(`/convert/${tool.id}`);
                                }
                                setActiveMenu(null);
                              }}
                            >
                              {tool.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="navbar-right">
          <Link href="/blog" className="navbar-blog-link">
            Blog
          </Link>
          {isAuthenticated ? (
            <>
              <Link href="/profile" className="navbar-user-link">
                <User size={16} />
                <span className="navbar-username">{user?.username}</span>
              </Link>
              <button onClick={handleLogout} className="navbar-logout-btn">
                <LogOut size={16} /> Logout
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="navbar-login-link">
                Log In
              </Link>
              <Link href="/signup" className="navbar-signup-btn">
                Sign Up
              </Link>
            </>
          )}
        </div>
      </nav>

      <SideDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
      />
    </>
  );
}
