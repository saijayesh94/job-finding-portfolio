import { useState } from 'react'
import {
  Row, Col, Card, Typography, Tag, Button, Empty, Spin,
  Space, Badge, Divider, Slider, Select, Modal, Descriptions,
} from 'antd'
import {
  CalendarOutlined, TrophyOutlined, LinkOutlined,
  EnvironmentOutlined, BankOutlined, ArrowLeftOutlined,
} from '@ant-design/icons'
import { useData } from '../hooks/useData'
import ScoreBar from '../components/ScoreBar'
import TierBadge from '../components/TierBadge'

const { Title, Text, Paragraph } = Typography

function html2text(html) {
  if (!html) return ''
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

export default function Leads() {
  const { data: index, loading: iLoading } = useData('/data/leads/index.json')
  const dates = index?.dates || []
  const [selectedDate, setSelectedDate] = useState(null)
  const activeDate = selectedDate || dates[0]?.date

  if (iLoading) return <div style={{ textAlign: 'center', paddingTop: 80 }}><Spin size="large" /></div>
  if (dates.length === 0) {
    return (
      <Card bordered={false}>
        <Empty
          description={
            <span>No job leads yet.<br />Run <code>pipeline.py score-write</code> then <code>pipeline.py export</code>.</span>
          }
        />
      </Card>
    )
  }

  return (
    <Row gutter={16} style={{ alignItems: 'flex-start' }}>
      {/* Date sidebar */}
      <Col xs={24} md={5} lg={4}>
        <Card
          title={<Space><CalendarOutlined />Dates</Space>}
          bordered={false}
          bodyStyle={{ padding: '8px 0' }}
          style={{ position: 'sticky', top: 80 }}
        >
          {dates.map(({ date, count, top_score }) => (
            <div
              key={date}
              onClick={() => setSelectedDate(date)}
              style={{
                padding: '10px 16px',
                cursor: 'pointer',
                background: activeDate === date ? '#e6f4ff' : 'transparent',
                borderLeft: activeDate === date ? '3px solid #1677ff' : '3px solid transparent',
                transition: 'all 0.15s',
              }}
            >
              <div style={{ fontWeight: activeDate === date ? 700 : 400, fontSize: 13 }}>{date}</div>
              <Space size={4}>
                <Badge count={count} color="#1677ff" size="small" />
                {top_score && <Text type="secondary" style={{ fontSize: 11 }}>top {top_score}</Text>}
              </Space>
            </div>
          ))}
        </Card>
      </Col>

      {/* Leads panel */}
      <Col xs={24} md={19} lg={20}>
        <LeadsForDate date={activeDate} />
      </Col>
    </Row>
  )
}

function LeadsForDate({ date }) {
  const { data, loading } = useData(date ? `/data/leads/${date}.json` : null)
  const [minScore, setMinScore] = useState(50)
  const [sectorFilter, setSectorFilter] = useState(null)
  const [geoFilter, setGeoFilter] = useState(null)
  const [selected, setSelected] = useState(null)

  if (!date) return <Empty description="Select a date" />
  if (loading) return <div style={{ textAlign: 'center', paddingTop: 60 }}><Spin size="large" /></div>

  const allLeads = data?.leads || []

  const sectors = [...new Set(allLeads.map(j => j.company?.sector).filter(Boolean))]
  const geos = [...new Set(allLeads.map(j => j.company?.geography).filter(Boolean))]

  const filtered = allLeads.filter(j =>
    j.score >= minScore &&
    (!sectorFilter || j.company?.sector === sectorFilter) &&
    (!geoFilter || j.company?.geography === geoFilter)
  )

  return (
    <div>
      {/* Header */}
      <Card bordered={false} style={{ marginBottom: 16 }}>
        <Row align="middle" gutter={16}>
          <Col flex="auto">
            <Title level={4} style={{ margin: 0 }}>
              <TrophyOutlined style={{ color: '#1677ff', marginRight: 8 }} />
              {date}
            </Title>
            <Text type="secondary">
              {filtered.length} of {allLeads.length} leads · scored from {data?.total_scored || 0} total jobs
            </Text>
          </Col>
          <Col>
            <Space wrap>
              <div>
                <Text style={{ fontSize: 12, color: '#888' }}>Min score: {minScore}</Text>
                <Slider
                  min={0} max={100} value={minScore}
                  onChange={setMinScore}
                  style={{ width: 120, margin: '0 8px' }}
                />
              </div>
              <Select
                placeholder="Sector"
                allowClear
                style={{ width: 140 }}
                onChange={setSectorFilter}
                options={sectors.map(s => ({ label: s, value: s }))}
              />
              <Select
                placeholder="Geography"
                allowClear
                style={{ width: 140 }}
                onChange={setGeoFilter}
                options={geos.map(g => ({ label: g, value: g }))}
              />
            </Space>
          </Col>
        </Row>
      </Card>

      {filtered.length === 0 ? (
        <Empty description="No leads match the current filters." />
      ) : (
        <Row gutter={[16, 16]}>
          {filtered.map((job, i) => (
            <Col key={i} xs={24} sm={12} xl={8}>
              <JobCard job={job} rank={i + 1} onClick={() => setSelected(job)} />
            </Col>
          ))}
        </Row>
      )}

      <JobDetailModal job={selected} onClose={() => setSelected(null)} />
    </div>
  )
}

function JobCard({ job, rank, onClick }) {
  const funding = job.company?.funding || {}
  const skillHits = [
    ...(job.breakdown?.skills?.core_hits || []),
    ...(job.breakdown?.skills?.secondary_hits || []),
  ].slice(0, 6)

  return (
    <Card
      bordered={false}
      hoverable
      onClick={onClick}
      style={{
        borderTop: rank === 1 ? '3px solid #52c41a' : rank <= 3 ? '3px solid #1677ff' : '1px solid #f0f0f0',
        height: '100%',
      }}
    >
      <Space style={{ marginBottom: 8, width: '100%', justifyContent: 'space-between' }} align="start">
        <div>
          <Text strong style={{ fontSize: 14, display: 'block' }}>{job.title}</Text>
          <Text type="secondary" style={{ fontSize: 12 }}>{job.company?.name}</Text>
        </div>
        <Tag color={rank === 1 ? 'green' : 'blue'}>#{rank}</Tag>
      </Space>

      <ScoreBar score={job.score} breakdown={job.breakdown} />

      <Divider style={{ margin: '10px 0' }} />

      <Space size={[6, 4]} wrap style={{ marginBottom: 8 }}>
        {job.company?.sector && <Tag color="purple">{job.company.sector}</Tag>}
        <TierBadge tier={job.company?.tier || 'warm'} />
        {job.location && (
          <Tag icon={<EnvironmentOutlined />} color="cyan">{job.location}</Tag>
        )}
      </Space>

      {funding.round && (
        <div style={{ marginBottom: 6 }}>
          <Text type="secondary" style={{ fontSize: 11 }}>
            {funding.round} {funding.amount} · {funding.date}
          </Text>
        </div>
      )}

      {skillHits.length > 0 && (
        <div>
          {skillHits.map(s => (
            <Tag key={s} style={{ fontSize: 10, marginBottom: 3 }}>{s}</Tag>
          ))}
        </div>
      )}

      <div style={{ marginTop: 10 }}>
        <Button
          type="primary"
          size="small"
          icon={<LinkOutlined />}
          href={job.url}
          target="_blank"
          onClick={e => e.stopPropagation()}
        >
          Apply
        </Button>
      </div>
    </Card>
  )
}

function JobDetailModal({ job, onClose }) {
  if (!job) return null
  const bd = job.breakdown || {}
  const funding = job.company?.funding || {}

  return (
    <Modal
      open={!!job}
      onCancel={onClose}
      footer={[
        <Button key="close" onClick={onClose} icon={<ArrowLeftOutlined />}>Close</Button>,
        <Button key="apply" type="primary" icon={<LinkOutlined />} href={job.url} target="_blank">
          Apply
        </Button>,
      ]}
      width={700}
      title={
        <Space>
          <TrophyOutlined style={{ color: '#1677ff' }} />
          {job.title} — {job.company?.name}
        </Space>
      }
    >
      <Space size={4} wrap style={{ marginBottom: 12 }}>
        {job.company?.sector && <Tag color="purple">{job.company.sector}</Tag>}
        <TierBadge tier={job.company?.tier || 'warm'} />
        {job.location && <Tag icon={<EnvironmentOutlined />}>{job.location}</Tag>}
      </Space>

      <div style={{ marginBottom: 16 }}>
        <ScoreBar score={job.score} breakdown={bd} />
      </div>

      {/* Match breakdown */}
      <Card size="small" title="Match Breakdown" style={{ marginBottom: 12 }}>
        <Descriptions column={2} size="small">
          <Descriptions.Item label="Role">{bd.role?.score ?? 0}/35 {bd.role?.matched && `(${bd.role.matched})`}</Descriptions.Item>
          <Descriptions.Item label="Seniority">{bd.seniority?.score ?? 0}/20 {bd.seniority?.rejected_keyword && `⚠ ${bd.seniority.rejected_keyword}`}</Descriptions.Item>
          <Descriptions.Item label="Skills">{bd.skills?.score ?? 0}/25</Descriptions.Item>
          <Descriptions.Item label="Location">{bd.location?.score ?? 0}/15 ({bd.location?.reason})</Descriptions.Item>
          <Descriptions.Item label="Freshness">{bd.freshness?.score ?? 0}/5 ({bd.freshness?.days_since_funding}d ago)</Descriptions.Item>
          <Descriptions.Item label="Total"><Text strong>{job.score}/100</Text></Descriptions.Item>
        </Descriptions>
        {(bd.skills?.core_hits?.length > 0 || bd.skills?.secondary_hits?.length > 0) && (
          <div style={{ marginTop: 8 }}>
            <Text style={{ fontSize: 12, color: '#888' }}>Skill hits: </Text>
            {[...(bd.skills?.core_hits || []), ...(bd.skills?.secondary_hits || [])].map(s => (
              <Tag key={s} style={{ fontSize: 11 }}>{s}</Tag>
            ))}
          </div>
        )}
      </Card>

      {/* Funding */}
      {(funding.round || funding.amount) && (
        <Card size="small" title="Funding" style={{ marginBottom: 12 }}>
          <Descriptions column={2} size="small">
            <Descriptions.Item label="Round">{funding.round || '—'}</Descriptions.Item>
            <Descriptions.Item label="Amount">{funding.amount || '—'}</Descriptions.Item>
            <Descriptions.Item label="Date">{funding.date || '—'}</Descriptions.Item>
            {funding.source_url && (
              <Descriptions.Item label="Source">
                <a href={funding.source_url} target="_blank" rel="noreferrer">{funding.source_title || 'Link'}</a>
              </Descriptions.Item>
            )}
          </Descriptions>
        </Card>
      )}

      {/* Job description */}
      <Card size="small" title="Job Description">
        <Paragraph style={{ fontSize: 13, maxHeight: 200, overflow: 'auto', margin: 0 }}>
          {html2text(job.content_html) || 'No description available.'}
        </Paragraph>
      </Card>
    </Modal>
  )
}
