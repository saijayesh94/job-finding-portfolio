import { Tag } from 'antd'
import { FireOutlined, ThunderboltOutlined, CloudOutlined, InboxOutlined } from '@ant-design/icons'

const config = {
  hot:     { color: 'red',    icon: <FireOutlined />,         label: 'Hot' },
  warm:    { color: 'orange', icon: <ThunderboltOutlined />,  label: 'Warm' },
  cool:    { color: 'blue',   icon: <CloudOutlined />,        label: 'Cool' },
  archive: { color: 'default',icon: <InboxOutlined />,        label: 'Archive' },
}

export default function TierBadge({ tier }) {
  const t = config[tier] || config.warm
  return (
    <Tag color={t.color} icon={t.icon} style={{ fontWeight: 600 }}>
      {t.label}
    </Tag>
  )
}
