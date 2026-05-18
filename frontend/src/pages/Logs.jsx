import { Card, Typography, Spin, Empty, Tag, Space, Button } from 'antd'
import { FileTextOutlined, ReloadOutlined } from '@ant-design/icons'
import { useState } from 'react'
import { useData } from '../hooks/useData'

const { Title, Text } = Typography

function classifyLine(line) {
  const l = line.toLowerCase()
  if (l.includes('error') || l.includes('fail') || l.includes('traceback')) return 'log-error'
  if (l.includes('warn') || l.includes('skip')) return 'log-warn'
  if (l.includes('ok') || l.includes('success') || l.includes('done') || l.includes('qualified') || l.includes('ingest')) return 'log-ok'
  return ''
}

export default function Logs() {
  const [key, setKey] = useState(0)
  const { data, loading } = useData(`/data/logs/recent.json?v=${key}`)

  const lines = data?.lines || []

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <Title level={3} style={{ margin: 0 }}>
          <FileTextOutlined style={{ marginRight: 8 }} />Pipeline Logs
        </Title>
        <Button icon={<ReloadOutlined />} onClick={() => setKey(k => k + 1)}>
          Refresh
        </Button>
      </div>

      <Card bordered={false} style={{ marginBottom: 16 }}>
        <Space>
          <Tag color="green">Green = success</Tag>
          <Tag color="gold">Yellow = warning/skip</Tag>
          <Tag color="red">Red = error</Tag>
          <Tag>White = info</Tag>
        </Space>
      </Card>

      <Card bordered={false}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}><Spin size="large" /></div>
        ) : lines.length === 0 ? (
          <Empty description="No logs yet. Logs appear after pipeline runs." />
        ) : (
          <div className="terminal-log">
            {lines.map((line, i) => (
              <div key={i} className={classifyLine(line)}>
                {line}
              </div>
            ))}
          </div>
        )}
      </Card>

      {data?.last_updated && (
        <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 8 }}>
          Last updated: {new Date(data.last_updated).toLocaleString()}
        </Text>
      )}
    </div>
  )
}
