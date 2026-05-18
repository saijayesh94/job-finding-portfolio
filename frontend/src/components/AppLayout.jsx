import { useState } from 'react'
import { Layout, Menu, Typography, Badge, Space } from 'antd'
import {
  DashboardOutlined,
  FileSearchOutlined,
  BankOutlined,
  UserOutlined,
  FileTextOutlined,
  RocketOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
} from '@ant-design/icons'
import { useNavigate, useLocation } from 'react-router-dom'

const { Sider, Content, Header } = Layout
const { Text } = Typography

const menuItems = [
  { key: '/', icon: <DashboardOutlined />, label: 'Dashboard' },
  { key: '/leads', icon: <FileSearchOutlined />, label: 'Job Leads' },
  { key: '/companies', icon: <BankOutlined />, label: 'Companies' },
  { key: '/profile', icon: <UserOutlined />, label: 'My Profile' },
  { key: '/logs', icon: <FileTextOutlined />, label: 'Logs' },
]

export default function AppLayout({ children }) {
  const [collapsed, setCollapsed] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  const selectedKey = menuItems.find(
    (item) => item.key !== '/' && location.pathname.startsWith(item.key)
  )?.key || '/'

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        theme="dark"
        width={220}
        trigger={null}
        style={{
          background: '#0a0f1e',
          position: 'fixed',
          height: '100vh',
          left: 0,
          top: 0,
          zIndex: 100,
        }}
      >
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: collapsed ? '20px 16px' : '20px 20px',
          borderBottom: '1px solid #1e2a45',
          marginBottom: 8,
          transition: 'padding 0.2s',
        }}>
          <RocketOutlined style={{ fontSize: 22, color: '#1677ff' }} />
          {!collapsed && (
            <div>
              <Text strong style={{ color: '#fff', fontSize: 14, display: 'block', lineHeight: 1.2 }}>
                Job Pipeline
              </Text>
              <Text style={{ color: '#8892a4', fontSize: 11 }}>Sai Ganesh</Text>
            </div>
          )}
        </div>

        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{ background: 'transparent', border: 'none' }}
        />
      </Sider>

      <Layout style={{ marginLeft: collapsed ? 80 : 220, transition: 'margin 0.2s' }}>
        <Header style={{
          background: '#fff',
          padding: '0 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
          position: 'sticky',
          top: 0,
          zIndex: 99,
          height: 56,
        }}>
          <Space>
            <span
              onClick={() => setCollapsed(!collapsed)}
              style={{ cursor: 'pointer', fontSize: 18, color: '#555', padding: '4px 8px' }}
            >
              {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            </span>
            <Text style={{ color: '#888', fontSize: 13 }}>
              {menuItems.find(m => m.key === selectedKey)?.label}
            </Text>
          </Space>
          <Badge
            status="processing"
            text={<Text style={{ fontSize: 12, color: '#888' }}>Auto-updates daily</Text>}
          />
        </Header>

        <Content style={{ padding: '24px', minHeight: 'calc(100vh - 56px)' }}>
          {children}
        </Content>
      </Layout>
    </Layout>
  )
}
