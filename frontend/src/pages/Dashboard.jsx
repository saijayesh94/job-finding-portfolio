import { Row, Col, Card, Statistic, Typography, Tag, Button, Empty, Spin, Space, Divider } from 'antd'
import {
  FireOutlined, ThunderboltOutlined, CloudOutlined, InboxOutlined,
  BankOutlined, TrophyOutlined, CalendarOutlined, SyncOutlined,
  ArrowRightOutlined,
} from '@ant-design/icons'
import {
  PieChart, Pie, Cell, Tooltip as RTooltip, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, ResponsiveContainer, Legend,
} from 'recharts'
import { useNavigate } from 'react-router-dom'
import { useData } from '../hooks/useData'
import ScoreBar from '../components/ScoreBar'
import TierBadge from '../components/TierBadge'

const { Title, Text } = Typography

const PIE_COLORS = ['#1677ff', '#52c41a', '#faad14', '#f5222d', '#722ed1', '#13c2c2', '#eb2f96']

function buildStats(companies) {
  const tiers = { hot: 0, warm: 0, cool: 0, archive: 0 }
  const sectors = {}
  const geos = {}
  Object.values(companies).forEach((c) => {
    const t = c.tier || 'warm'
    tiers[t] = (tiers[t] || 0) + 1
    const s = c.sector || 'Other'
    sectors[s] = (sectors[s] || 0) + 1
    const g = c.geography || 'Other'
    geos[g] = (geos[g] || 0) + 1
  })
  return { tiers, sectors, geos }
}

export default function Dashboard() {
  const navigate = useNavigate()
  const { data: compData, loading: cLoading } = useData('/data/companies.json')
  const { data: leadsIndex, loading: lLoading } = useData('/data/leads/index.json')

  if (cLoading || lLoading) {
    return <div style={{ textAlign: 'center', paddingTop: 80 }}><Spin size="large" /></div>
  }

  const companies = compData?.companies || {}
  const total = Object.keys(companies).length
  const { tiers, sectors, geos } = buildStats(companies)
  const lastUpdated = compData?.meta?.last_updated
    ? new Date(compData.meta.last_updated).toLocaleString()
    : '—'

  const dates = leadsIndex?.dates || []
  const latestDate = dates[0]
  const todayLeads = latestDate?.count || 0

  const sectorData = Object.entries(sectors).map(([name, value]) => ({ name, value }))
  const geoData = Object.entries(geos)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, value]) => ({ name, value }))

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <Title level={3} style={{ margin: 0 }}>Dashboard</Title>
        <Text type="secondary">Last updated: {lastUpdated}</Text>
      </div>

      {/* Stats Row */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={8} md={4}>
          <Card bordered={false} style={{ background: '#1677ff', color: '#fff' }}>
            <Statistic
              title={<Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>Total Companies</Text>}
              value={total}
              prefix={<BankOutlined />}
              valueStyle={{ color: '#fff', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card bordered={false} style={{ background: '#fff2e8', borderLeft: '4px solid #ff4d4f' }}>
            <Statistic
              title={<Text style={{ color: '#cf1322', fontSize: 13 }}>Hot</Text>}
              value={tiers.hot}
              prefix={<FireOutlined style={{ color: '#ff4d4f' }} />}
              valueStyle={{ color: '#cf1322', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card bordered={false} style={{ background: '#fff7e6', borderLeft: '4px solid #fa8c16' }}>
            <Statistic
              title={<Text style={{ color: '#d46b08', fontSize: 13 }}>Warm</Text>}
              value={tiers.warm}
              prefix={<ThunderboltOutlined style={{ color: '#fa8c16' }} />}
              valueStyle={{ color: '#d46b08', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card bordered={false} style={{ background: '#e6f4ff', borderLeft: '4px solid #1677ff' }}>
            <Statistic
              title={<Text style={{ color: '#0958d9', fontSize: 13 }}>Cool</Text>}
              value={tiers.cool}
              prefix={<CloudOutlined style={{ color: '#1677ff' }} />}
              valueStyle={{ color: '#0958d9', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card bordered={false} style={{ background: '#fafafa', borderLeft: '4px solid #d9d9d9' }}>
            <Statistic
              title={<Text style={{ color: '#888', fontSize: 13 }}>Archive</Text>}
              value={tiers.archive}
              prefix={<InboxOutlined style={{ color: '#d9d9d9' }} />}
              valueStyle={{ color: '#888', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card bordered={false} style={{ background: '#f6ffed', borderLeft: '4px solid #52c41a' }}>
            <Statistic
              title={<Text style={{ color: '#389e0d', fontSize: 13 }}>Today's Leads</Text>}
              value={todayLeads}
              prefix={<TrophyOutlined style={{ color: '#52c41a' }} />}
              valueStyle={{ color: '#389e0d', fontWeight: 700 }}
            />
          </Card>
        </Col>
      </Row>

      {/* Latest Leads + Charts */}
      <Row gutter={[16, 16]}>
        {/* Latest leads */}
        <Col xs={24} lg={14}>
          <Card
            title={
              <Space>
                <TrophyOutlined style={{ color: '#1677ff' }} />
                <span>Latest Job Leads</span>
                {latestDate && <Tag color="blue">{latestDate.date}</Tag>}
              </Space>
            }
            extra={
              <Button type="link" onClick={() => navigate('/leads')} icon={<ArrowRightOutlined />}>
                View all
              </Button>
            }
            bordered={false}
            style={{ height: '100%' }}
          >
            <LatestLeadsPreview date={latestDate?.date} />
          </Card>
        </Col>

        {/* Sector pie */}
        <Col xs={24} lg={10}>
          <Card
            title={<Space><BankOutlined />Companies by Sector</Space>}
            bordered={false}
          >
            {sectorData.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={sectorData}
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {sectorData.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <RTooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : <Empty description="No data yet" />}
          </Card>
        </Col>

        {/* Geo bar chart */}
        <Col xs={24}>
          <Card
            title={<Space><CalendarOutlined />Companies by Geography</Space>}
            bordered={false}
          >
            {geoData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={geoData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <RTooltip />
                  <Bar dataKey="value" fill="#1677ff" radius={[4, 4, 0, 0]} name="Companies" />
                </BarChart>
              </ResponsiveContainer>
            ) : <Empty description="No data yet" />}
          </Card>
        </Col>

        {/* Tier Definitions */}
        <Col xs={24}>
          <Card title="Tier Definitions" bordered={false} size="small">
            <Row gutter={16}>
              {[
                { tier: 'hot', desc: '0–14 days since funding · re-checked every 3 days' },
                { tier: 'warm', desc: '15–60 days since funding · re-checked every 7 days' },
                { tier: 'cool', desc: '61–90 days since funding · re-checked every 14 days' },
                { tier: 'archive', desc: 'Over 90 days · no longer actively checked' },
              ].map(({ tier, desc }) => (
                <Col key={tier} xs={24} sm={12} md={6}>
                  <Space direction="vertical" size={2} style={{ padding: '8px 0' }}>
                    <TierBadge tier={tier} />
                    <Text type="secondary" style={{ fontSize: 12 }}>{desc}</Text>
                  </Space>
                </Col>
              ))}
            </Row>
          </Card>
        </Col>
      </Row>
    </div>
  )
}

function LatestLeadsPreview({ date }) {
  const { data, loading } = useData(date ? `/data/leads/${date}.json` : '/data/leads/index.json')

  if (!date) return <Empty description="No leads generated yet. Run score-write + export." />
  if (loading) return <Spin />

  const leads = data?.leads?.slice(0, 3) || []
  if (leads.length === 0) return <Empty description="No qualified leads for this date." />

  return (
    <Space direction="vertical" style={{ width: '100%' }} size={12}>
      {leads.map((job, i) => (
        <div key={i} style={{
          border: '1px solid #f0f0f0',
          borderRadius: 8,
          padding: '12px 14px',
          background: i === 0 ? '#f6ffed' : '#fafafa',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <Text strong style={{ fontSize: 14 }}>{job.title}</Text>
            <Tag color={i === 0 ? 'green' : 'blue'}>#{i + 1}</Tag>
          </div>
          <Text type="secondary" style={{ fontSize: 12 }}>{job.company?.name} · {job.location}</Text>
          <div style={{ marginTop: 8 }}>
            <ScoreBar score={job.score} breakdown={job.breakdown} />
          </div>
          {job.breakdown?.skills?.core_hits?.length > 0 && (
            <div style={{ marginTop: 6 }}>
              {job.breakdown.skills.core_hits.slice(0, 5).map((s) => (
                <Tag key={s} style={{ fontSize: 11, marginBottom: 2 }}>{s}</Tag>
              ))}
            </div>
          )}
        </div>
      ))}
    </Space>
  )
}
