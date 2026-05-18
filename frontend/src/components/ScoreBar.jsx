import { Progress, Tooltip } from 'antd'

function scoreColor(score) {
  if (score >= 75) return '#52c41a'
  if (score >= 60) return '#1677ff'
  if (score >= 50) return '#faad14'
  return '#ff4d4f'
}

export default function ScoreBar({ score, breakdown, showLabel = true }) {
  const tooltipContent = breakdown ? (
    <div style={{ fontSize: 12 }}>
      <div>Role: {breakdown.role?.score ?? 0}/35</div>
      <div>Seniority: {breakdown.seniority?.score ?? 0}/20</div>
      <div>Skills: {breakdown.skills?.score ?? 0}/25</div>
      <div>Location: {breakdown.location?.score ?? 0}/15</div>
      <div>Freshness: {breakdown.freshness?.score ?? 0}/5</div>
    </div>
  ) : null

  return (
    <Tooltip title={tooltipContent} placement="top">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Progress
          percent={score}
          size="small"
          strokeColor={scoreColor(score)}
          showInfo={false}
          style={{ flex: 1, minWidth: 80 }}
          className="score-progress"
        />
        {showLabel && (
          <span style={{ fontWeight: 700, color: scoreColor(score), fontSize: 13, minWidth: 32 }}>
            {score}
          </span>
        )}
      </div>
    </Tooltip>
  )
}
