import { useState } from 'react'
import { Table, Input, Select, Space, Card, Typography, Tag, Button, Spin, Empty } from 'antd'
import { SearchOutlined, EyeOutlined, BankOutlined, LinkOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useData } from '../hooks/useData'
import TierBadge from '../components/TierBadge'
import ScoreBar from '../components/ScoreBar'

const { Title, Text } = Typography

const TIER_ORDER = { hot: 0, warm: 1, cool: 2, archive: 3 }

export default function Companies() {
  const navigate = useNavigate()
  const { data, loading } = useData('/data/companies.json')
  const [search, setSearch] = useState('')
  const [tierFilter, setTierFilter] = useState(null)
  const [sectorFilter, setSectorFilter] = useState(null)
  const [geoFilter, setGeoFilter] = useState(null)

  if (loading) return <div style={{ textAlign: 'center', paddingTop: 80 }}><Spin size="large" /></div>

  const companies = Object.values(data?.companies || {})

  const sectors = [...new Set(companies.map(c => c.sector).filter(Boolean))].sort()
  const geos = [...new Set(companies.map(c => c.geography).filter(Boolean))].sort()

  const filtered = companies.filter(c => {
    const matchSearch = !search ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      (c.domain || '').toLowerCase().includes(search.toLowerCase())
    const matchTier = !tierFilter || c.tier === tierFilter
    const matchSector = !sectorFilter || c.sector === sectorFilter
    const matchGeo = !geoFilter || c.geography === geoFilter
    return matchSearch && matchTier && matchSector && matchGeo
  }).sort((a, b) => (TIER_ORDER[a.tier] ?? 1) - (TIER_ORDER[b.tier] ?? 1))

  const columns = [
    {
      title: 'Company',
      dataIndex: 'name',
      key: 'name',
      render: (name, row) => (
        <div>
          <Button
            type="link"
            style={{ padding: 0, height: 'auto', fontWeight: 600 }}
            onClick={() => navigate(`/companies/${row.slug}`)}
          >
            {name}
          </Button>
          {row.domain && (
            <div>
              <Text type="secondary" style={{ fontSize: 11 }}>{row.domain}</Text>
              <a href={`https://${row.domain}`} target="_blank" rel="noreferrer" style={{ marginLeft: 6 }}>
                <LinkOutlined style={{ fontSize: 11 }} />
              </a>
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Sector',
      dataIndex: 'sector',
      key: 'sector',
      render: (v) => v ? <Tag color="purple">{v}</Tag> : '—',
    },
    {
      title: 'Geography',
      dataIndex: 'geography',
      key: 'geography',
      render: (v) => v ? <Tag color="cyan">{v}</Tag> : '—',
    },
    {
      title: 'Tier',
      dataIndex: 'tier',
      key: 'tier',
      render: (v) => <TierBadge tier={v || 'warm'} />,
      sorter: (a, b) => (TIER_ORDER[a.tier] ?? 1) - (TIER_ORDER[b.tier] ?? 1),
    },
    {
      title: 'Funding',
      key: 'funding',
      render: (_, row) => {
        const f = row.funding || {}
        return f.round ? (
          <div>
            <Text strong style={{ fontSize: 12 }}>{f.round}</Text>
            {f.amount && <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>{f.amount}</Text>}
            {f.date && <Text type="secondary" style={{ fontSize: 11 }}>{f.date}</Text>}
          </div>
        ) : '—'
      },
    },
    {
      title: 'Jobs',
      key: 'jobs',
      render: (_, row) => {
        const n = (row.jobs || []).length
        return n > 0 ? <Tag color="green">{n} open</Tag> : <Text type="secondary">—</Text>
      },
      sorter: (a, b) => (a.jobs?.length || 0) - (b.jobs?.length || 0),
    },
    {
      title: 'Last Checked',
      dataIndex: 'last_checked',
      key: 'last_checked',
      render: (v) => v ? (
        <Text type="secondary" style={{ fontSize: 11 }}>
          {new Date(v).toLocaleDateString()}
        </Text>
      ) : <Text type="secondary" style={{ fontSize: 11 }}>Never</Text>,
    },
    {
      title: '',
      key: 'actions',
      render: (_, row) => (
        <Button
          size="small"
          icon={<EyeOutlined />}
          onClick={() => navigate(`/companies/${row.slug}`)}
        >
          View
        </Button>
      ),
    },
  ]

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <Title level={3} style={{ margin: 0 }}>
          <BankOutlined style={{ marginRight: 8 }} />Companies
        </Title>
        <Text type="secondary">{filtered.length} of {companies.length} companies</Text>
      </div>

      <Card bordered={false} style={{ marginBottom: 16 }}>
        <Space wrap>
          <Input
            prefix={<SearchOutlined />}
            placeholder="Search name or domain…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ width: 220 }}
            allowClear
          />
          <Select
            placeholder="Tier"
            allowClear
            style={{ width: 120 }}
            onChange={setTierFilter}
            options={[
              { label: 'Hot', value: 'hot' },
              { label: 'Warm', value: 'warm' },
              { label: 'Cool', value: 'cool' },
              { label: 'Archive', value: 'archive' },
            ]}
          />
          <Select
            placeholder="Sector"
            allowClear
            style={{ width: 160 }}
            onChange={setSectorFilter}
            options={sectors.map(s => ({ label: s, value: s }))}
          />
          <Select
            placeholder="Geography"
            allowClear
            style={{ width: 160 }}
            onChange={setGeoFilter}
            options={geos.map(g => ({ label: g, value: g }))}
          />
        </Space>
      </Card>

      <Card bordered={false}>
        {companies.length === 0 ? (
          <Empty description="No companies tracked yet. Run ingest-funding." />
        ) : (
          <Table
            dataSource={filtered}
            columns={columns}
            rowKey="slug"
            pagination={{ pageSize: 20, showSizeChanger: false }}
            size="middle"
            scroll={{ x: 900 }}
          />
        )}
      </Card>
    </div>
  )
}
