import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis,
  PolarRadiusAxis, ResponsiveContainer, Tooltip,
} from 'recharts'

const SKILL_CATEGORIES = [
  'Technical', 'Communication', 'Leadership',
  'Problem Solving', 'Teamwork', 'Domain Expertise',
]

function scoreCategory(skills, category) {
  const keywords = {
    Technical: ['python', 'java', 'javascript', 'react', 'node', 'sql', 'api', 'docker', 'kubernetes', 'aws', 'azure', 'git', 'typescript', 'go', 'rust', 'c++', 'machine learning', 'ai', 'data'],
    Communication: ['communication', 'presentation', 'writing', 'documentation', 'stakeholder', 'reporting'],
    Leadership: ['leadership', 'management', 'mentor', 'team lead', 'director', 'scrum', 'agile', 'project'],
    'Problem Solving': ['algorithm', 'debugging', 'analysis', 'optimization', 'architecture', 'design', 'problem'],
    Teamwork: ['collaboration', 'cross-functional', 'team', 'agile', 'scrum', 'pair', 'review'],
    'Domain Expertise': ['finance', 'healthcare', 'ecommerce', 'saas', 'marketing', 'security', 'devops', 'ml', 'ai'],
  }

  const lowerSkills = skills.map(s => s.toLowerCase()).join(' ')
  const kws = keywords[category] || []
  const matches = kws.filter(kw => lowerSkills.includes(kw)).length
  return Math.min(100, 30 + (matches / kws.length) * 70)
}

export default function SkillsChart({ skills = [] }) {
  const data = SKILL_CATEGORIES.map(cat => ({
    subject: cat,
    score: Math.round(scoreCategory(skills, cat)),
    fullMark: 100,
  }))

  return (
    <ResponsiveContainer width="100%" height={300}>
      <RadarChart data={data}>
        <PolarGrid stroke="var(--border-accent)" />
        <PolarAngleAxis
          dataKey="subject"
          tick={{ fill: 'var(--text-muted)', fontSize: 12, fontFamily: 'var(--font-body)' }}
        />
        <PolarRadiusAxis
          angle={90}
          domain={[0, 100]}
          tick={{ fill: 'var(--text-muted)', fontSize: 10 }}
        />
        <Radar
          name="Skills"
          dataKey="score"
          stroke="var(--accent)"
          fill="var(--accent)"
          fillOpacity={0.15}
          strokeWidth={2}
        />
        <Tooltip
          contentStyle={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: 8,
            fontFamily: 'var(--font-body)',
            color: 'var(--text)',
          }}
          formatter={(val) => [`${val}/100`, 'Score']}
        />
      </RadarChart>
    </ResponsiveContainer>
  )
}
