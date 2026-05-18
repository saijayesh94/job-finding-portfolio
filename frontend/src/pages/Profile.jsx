import { Card, Row, Col, Typography, Tag, Space, Spin, Descriptions, Progress } from 'antd'
import {
  UserOutlined, MailOutlined, PhoneOutlined, EnvironmentOutlined,
  LinkedinOutlined, StarOutlined, BookOutlined, ToolOutlined,
} from '@ant-design/icons'
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'
import { useData } from '../hooks/useData'

const { Title, Text } = Typography

const SKILL_COLORS = { core: '#1677ff', secondary: '#52c41a', learning_or_basic: '#faad14', supporting: '#d9d9d9' }

const SCORE_WEIGHTS_COLORS = ['#1677ff', '#52c41a', '#faad14', '#f5222d', '#722ed1']

export default function Profile() {
  const { data: profile, loading } = useData('/data/profile.json')

  if (loading) return <div style={{ textAlign: 'center', paddingTop: 80 }}><Spin size="large" /></div>
  if (!profile) return null

  const candidate = profile.candidate || {}
  const roles = profile.role_families || {}
  const skills = profile.skills || {}
  const geo = profile.geography || {}
  const seniority = profile.seniority || {}
  const weights = profile.scoring_weights || {}
  const thresholds = profile.scoring_thresholds || {}
  const education = profile.education || []
  const auth = profile.work_authorization || {}

  const weightData = [
    { name: 'Role Match', value: weights.role_match || 35 },
    { name: 'Seniority', value: weights.seniority_match || 20 },
    { name: 'Skills', value: weights.skill_overlap || 25 },
    { name: 'Location', value: weights.location_match || 15 },
    { name: 'Freshness', value: weights.company_freshness || 5 },
  ]

  return (
    <div>
      <Title level={3} style={{ marginBottom: 24 }}>
        <UserOutlined style={{ marginRight: 8 }} />My Profile
      </Title>

      <Row gutter={[16, 16]}>
        {/* Candidate card */}
        <Col xs={24} md={10}>
          <Card bordered={false} style={{ background: 'linear-gradient(135deg, #0a0f1e 0%, #1677ff 100%)', color: '#fff' }}>
            <div style={{ textAlign: 'center', paddingBottom: 16 }}>
              <div style={{
                width: 72, height: 72, borderRadius: '50%',
                background: 'rgba(255,255,255,0.2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 32, color: '#fff', margin: '0 auto 12px',
              }}>
                {(candidate.name || 'S').charAt(0)}
              </div>
              <Title level={4} style={{ color: '#fff', margin: 0 }}>{candidate.name}</Title>
            </div>
            <Space direction="vertical" size={6} style={{ width: '100%' }}>
              {candidate.email && (
                <Space>
                  <MailOutlined style={{ color: 'rgba(255,255,255,0.7)' }} />
                  <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13 }}>{candidate.email}</Text>
                </Space>
              )}
              {candidate.phone && (
                <Space>
                  <PhoneOutlined style={{ color: 'rgba(255,255,255,0.7)' }} />
                  <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13 }}>{candidate.phone}</Text>
                </Space>
              )}
              {candidate.location && (
                <Space>
                  <EnvironmentOutlined style={{ color: 'rgba(255,255,255,0.7)' }} />
                  <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13 }}>{candidate.location}</Text>
                </Space>
              )}
              {candidate.linkedin && (
                <Space>
                  <LinkedinOutlined style={{ color: 'rgba(255,255,255,0.7)' }} />
                  <a href={`https://${candidate.linkedin}`} target="_blank" rel="noreferrer"
                    style={{ color: '#91caff', fontSize: 13 }}>
                    {candidate.linkedin}
                  </a>
                </Space>
              )}
            </Space>
            <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.2)' }}>
              <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12 }}>
                Experience: {profile.experience_years} years
              </Text>
            </div>
          </Card>

          {/* Education */}
          {education.length > 0 && (
            <Card title={<Space><BookOutlined />Education</Space>} bordered={false} style={{ marginTop: 16 }}>
              {education.map((e, i) => (
                <div key={i} style={{ marginBottom: i < education.length - 1 ? 12 : 0 }}>
                  <Text strong style={{ display: 'block', fontSize: 13 }}>{e.degree}</Text>
                  <Text type="secondary" style={{ fontSize: 12 }}>{e.institution}</Text>
                  <div>
                    <Text type="secondary" style={{ fontSize: 12 }}>{e.location}</Text>
                    {e.grade && <Tag style={{ marginLeft: 8, fontSize: 11 }}>{e.grade}</Tag>}
                    {e.graduated && <Tag color="blue" style={{ fontSize: 11 }}>{e.graduated}</Tag>}
                  </div>
                </div>
              ))}
            </Card>
          )}

          {/* Work authorization */}
          <Card title="Work Authorization" bordered={false} style={{ marginTop: 16 }}>
            <Space direction="vertical" size={4} style={{ width: '100%' }}>
              {Object.entries(auth).filter(([k]) => k !== 'notes').map(([country, status]) => (
                <div key={country} style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text style={{ textTransform: 'capitalize', fontSize: 13 }}>{country}</Text>
                  <Tag color={
                    status === 'authorized' ? 'green' :
                    status.includes('remote') ? 'cyan' :
                    status.includes('sponsorship') ? 'orange' :
                    'default'
                  } style={{ fontSize: 11 }}>
                    {status.replace(/_/g, ' ')}
                  </Tag>
                </div>
              ))}
              {auth.notes && (
                <Text type="secondary" style={{ fontSize: 11, marginTop: 6, display: 'block' }}>
                  {auth.notes}
                </Text>
              )}
            </Space>
          </Card>
        </Col>

        <Col xs={24} md={14}>
          {/* Scoring weights */}
          <Card title={<Space><StarOutlined />Scoring Weights</Space>} bordered={false} style={{ marginBottom: 16 }}>
            <Row align="middle">
              <Col xs={24} sm={12}>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={weightData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value">
                      {weightData.map((_, i) => (
                        <Cell key={i} fill={SCORE_WEIGHTS_COLORS[i]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => `${v}%`} />
                  </PieChart>
                </ResponsiveContainer>
              </Col>
              <Col xs={24} sm={12}>
                <Space direction="vertical" size={8} style={{ width: '100%' }}>
                  {weightData.map((w, i) => (
                    <div key={w.name}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                        <Text style={{ fontSize: 12 }}>{w.name}</Text>
                        <Text strong style={{ fontSize: 12 }}>{w.value}</Text>
                      </div>
                      <Progress
                        percent={w.value}
                        strokeColor={SCORE_WEIGHTS_COLORS[i]}
                        showInfo={false}
                        size="small"
                      />
                    </div>
                  ))}
                  <div style={{ paddingTop: 8, borderTop: '1px solid #f0f0f0' }}>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Min score to qualify: <Text strong>{thresholds.min_total_score}</Text>/100
                    </Text>
                    <br />
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Max leads per day: <Text strong>{thresholds.max_leads_per_day}</Text>
                    </Text>
                  </div>
                </Space>
              </Col>
            </Row>
          </Card>

          {/* Target roles */}
          <Card title={<Space><StarOutlined />Target Roles</Space>} bordered={false} style={{ marginBottom: 16 }}>
            {[
              { label: 'Primary', key: 'primary', color: '#1677ff' },
              { label: 'Secondary', key: 'secondary', color: '#52c41a' },
              { label: 'Tertiary', key: 'tertiary', color: '#faad14' },
            ].map(({ label, key, color }) => (
              <div key={key} style={{ marginBottom: 12 }}>
                <Tag color={color} style={{ marginBottom: 6, fontWeight: 700 }}>{label}</Tag>
                <div>
                  {(roles[key] || []).map(r => (
                    <Tag key={r} style={{ marginBottom: 4, fontSize: 12 }}>{r}</Tag>
                  ))}
                </div>
              </div>
            ))}
          </Card>

          {/* Seniority */}
          <Card title="Seniority Targeting" bordered={false} style={{ marginBottom: 16 }}>
            <Row gutter={12}>
              <Col xs={12}>
                <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>Target</Text>
                {(seniority.target || []).map(s => (
                  <Tag key={s} color="green" style={{ marginBottom: 4 }}>{s}</Tag>
                ))}
              </Col>
              <Col xs={12}>
                <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>Reject</Text>
                {(seniority.reject || []).map(s => (
                  <Tag key={s} color="red" style={{ marginBottom: 4 }}>{s}</Tag>
                ))}
              </Col>
            </Row>
          </Card>
        </Col>

        {/* Skills full-width */}
        <Col xs={24}>
          <Card title={<Space><ToolOutlined />Skills</Space>} bordered={false}>
            {[
              { label: 'Core Skills', key: 'core', color: 'blue' },
              { label: 'Secondary Skills', key: 'secondary', color: 'green' },
              { label: 'Learning / Basic', key: 'learning_or_basic', color: 'gold' },
              { label: 'Supporting', key: 'supporting', color: 'default' },
            ].map(({ label, key, color }) => (
              <div key={key} style={{ marginBottom: 14 }}>
                <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 6 }}>{label}</Text>
                {(skills[key] || []).map(s => (
                  <Tag key={s} color={color} style={{ marginBottom: 4 }}>{s}</Tag>
                ))}
              </div>
            ))}
          </Card>
        </Col>

        {/* Geography */}
        <Col xs={24} md={12}>
          <Card title={<Space><EnvironmentOutlined />Geography Preferences</Space>} bordered={false}>
            <Descriptions column={1} size="small">
              <Descriptions.Item label="Remote">{geo.remote || '—'}</Descriptions.Item>
              <Descriptions.Item label="Relocation">{geo.relocation || '—'}</Descriptions.Item>
            </Descriptions>
            <div style={{ marginTop: 10 }}>
              <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                Target Countries
              </Text>
              {(geo.target_countries || []).map(c => (
                <Tag key={c} style={{ marginBottom: 4 }}>{c}</Tag>
              ))}
            </div>
            <div style={{ marginTop: 10 }}>
              <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                Preferred Cities
              </Text>
              {(geo.preferred_cities || []).map(c => (
                <Tag key={c} color="blue" style={{ marginBottom: 4 }}>{c}</Tag>
              ))}
            </div>
          </Card>
        </Col>

        {/* Domain interests */}
        <Col xs={24} md={12}>
          <Card title="Domain Interests" bordered={false}>
            {(profile.domain_interests || []).map(d => (
              <Tag key={d} color="purple" style={{ marginBottom: 6 }}>{d}</Tag>
            ))}
          </Card>
        </Col>
      </Row>
    </div>
  )
}
