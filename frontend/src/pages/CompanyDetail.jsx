import { Card, Row, Col, Typography, Tag, Button, Spin, Empty, Space, Descriptions, Table, Breadcrumb } from 'antd'
import { LinkOutlined, ArrowLeftOutlined, GlobalOutlined, EnvironmentOutlined } from '@ant-design/icons'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useData } from '../hooks/useData'
import TierBadge from '../components/TierBadge'
import ScoreBar from '../components/ScoreBar'

const { Title, Text } = Typography

function html2text(html) {
  if (!html) return ''
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

export default function CompanyDetail() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { data, loading } = useData('/data/companies.json')

  if (loading) return <div style={{ textAlign: 'center', paddingTop: 80 }}><Spin size="large" /></div>

  const company = data?.companies?.[slug]
  if (!company) {
    return (
      <Card bordered={false}>
        <Empty description="Company not found." />
        <Button style={{ marginTop: 16 }} onClick={() => navigate('/companies')}>
          Back to Companies
        </Button>
      </Card>
    )
  }

  const funding = company.funding || {}
  const careers = company.careers || {}
  const jobs = company.jobs || []

  const jobColumns = [
    {
      title: 'Title',
      dataIndex: 'title',
      key: 'title',
      render: (v, row) => (
        <a href={row.url} target="_blank" rel="noreferrer" style={{ fontWeight: 600 }}>
          {v}
        </a>
      ),
    },
    {
      title: 'Location',
      dataIndex: 'location',
      key: 'location',
      render: v => v ? <Tag icon={<EnvironmentOutlined />} color="cyan">{v}</Tag> : '—',
    },
    {
      title: 'Department',
      dataIndex: 'department',
      key: 'department',
      render: v => v ? <Tag>{v}</Tag> : '—',
    },
    {
      title: 'Posted',
      dataIndex: 'posted',
      key: 'posted',
      render: v => <Text type="secondary" style={{ fontSize: 12 }}>{v || '—'}</Text>,
    },
    {
      title: '',
      key: 'apply',
      render: (_, row) => (
        <Button size="small" type="primary" icon={<LinkOutlined />} href={row.url} target="_blank">
          Apply
        </Button>
      ),
    },
  ]

  return (
    <div>
      <Breadcrumb
        style={{ marginBottom: 16 }}
        items={[
          { title: <Link to="/companies">Companies</Link> },
          { title: company.name },
        ]}
      />

      {/* Company header */}
      <Card bordered={false} style={{ marginBottom: 16 }}>
        <Row align="middle" gutter={16}>
          <Col flex="auto">
            <Space align="center" size={12}>
              <div style={{
                width: 48, height: 48, borderRadius: 10,
                background: '#1677ff', display: 'flex', alignItems: 'center',
                justifyContent: 'center', fontSize: 22, color: '#fff', fontWeight: 700,
              }}>
                {company.name[0]}
              </div>
              <div>
                <Title level={3} style={{ margin: 0 }}>{company.name}</Title>
                <Space size={6} wrap>
                  <TierBadge tier={company.tier || 'warm'} />
                  {company.sector && <Tag color="purple">{company.sector}</Tag>}
                  {company.geography && <Tag color="cyan" icon={<EnvironmentOutlined />}>{company.geography}</Tag>}
                </Space>
              </div>
            </Space>
          </Col>
          <Col>
            <Space>
              {company.domain && (
                <Button icon={<GlobalOutlined />} href={`https://${company.domain}`} target="_blank">
                  Website
                </Button>
              )}
              {careers.url && (
                <Button type="primary" icon={<LinkOutlined />} href={careers.url} target="_blank">
                  Careers Page
                </Button>
              )}
              <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/companies')}>
                Back
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      <Row gutter={16}>
        {/* Funding card */}
        <Col xs={24} md={10}>
          <Card title="Funding" bordered={false} style={{ marginBottom: 16 }}>
            <Descriptions column={1} size="small">
              <Descriptions.Item label="Round">{funding.round || '—'}</Descriptions.Item>
              <Descriptions.Item label="Amount">{funding.amount || '—'}</Descriptions.Item>
              <Descriptions.Item label="Date">{funding.date || '—'}</Descriptions.Item>
              {funding.source_url && (
                <Descriptions.Item label="Source">
                  <a href={funding.source_url} target="_blank" rel="noreferrer">
                    {funding.source_title || 'Read article'}
                  </a>
                </Descriptions.Item>
              )}
              {funding.source_feed && (
                <Descriptions.Item label="Via">{funding.source_feed}</Descriptions.Item>
              )}
            </Descriptions>
          </Card>

          {/* ATS info */}
          {careers.ats && (
            <Card title="ATS" bordered={false} style={{ marginBottom: 16 }} size="small">
              <Descriptions column={1} size="small">
                <Descriptions.Item label="Platform">
                  <Tag color="blue">{careers.ats}</Tag>
                </Descriptions.Item>
                {careers.ats_token && (
                  <Descriptions.Item label="Token">{careers.ats_token}</Descriptions.Item>
                )}
              </Descriptions>
            </Card>
          )}

          {/* Tracking info */}
          <Card title="Tracking" bordered={false} size="small">
            <Descriptions column={1} size="small">
              <Descriptions.Item label="Added">
                {company.added_at ? new Date(company.added_at).toLocaleDateString() : '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Last Checked">
                {company.last_checked ? new Date(company.last_checked).toLocaleString() : 'Never'}
              </Descriptions.Item>
              <Descriptions.Item label="Jobs Seen">{(company.jobs_seen || []).length}</Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>

        {/* Jobs */}
        <Col xs={24} md={14}>
          <Card
            title={`Open Jobs (${jobs.length})`}
            bordered={false}
          >
            {jobs.length === 0 ? (
              <Empty description="No jobs ingested yet for this company." />
            ) : (
              <>
                <Table
                  dataSource={jobs}
                  columns={jobColumns}
                  rowKey="id"
                  pagination={false}
                  size="small"
                  expandable={{
                    expandedRowRender: row => (
                      <Text style={{ fontSize: 12, color: '#555' }}>
                        {html2text(row.content_html)?.slice(0, 500) || 'No description.'}
                      </Text>
                    ),
                  }}
                />
              </>
            )}
          </Card>
        </Col>
      </Row>
    </div>
  )
}
