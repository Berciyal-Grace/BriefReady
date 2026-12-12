import { supabase } from './supabase'
import { useEffect, useMemo, useState } from 'react'
import './App.css'
import landingPhoto from './assets/briefready-landingpage.jpg'

const STORAGE_KEY = 'briefready-projects-v1'

const navigation = [
  { section: 'WORKSPACE', items: [
    ['Dashboard', '⌂'],
    ['New Project', '+'],
    ['My Projects', '▤'],
  ]},
  { section: 'PROJECT WORKFLOW', items: [
    ['Requirement Analysis', '◈'],
    ['Technical Review', '⌘'],
    ['Clarification Questions', '?'],
    ['Client Responses', '↳'],
    ['Final Project Brief', '▧'],
  ]},
  { section: 'PREFERENCES', items: [
    ['Settings', '⚙'],
  ]},
]

function readProjects() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || []

    return saved.map(project => {
      const requirements = project.requirements || analyseRequest(project.request || '')

      return {
        ...project,
        requirements,
        questions: project.questions || makeQuestions(requirements),
        responses: project.responses || [],
        technical: project.technical?.length ? project.technical : defaultTechnical(),
        deliverables: project.deliverables || [],
        briefNotes: project.briefNotes || '',
        status: project.status || 'In Progress',
        createdAt: project.createdAt || new Date().toISOString(),
        updatedAt: project.updatedAt || project.createdAt || new Date().toISOString(),
      }
    })
  } catch {
    return []
  }
}


function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function formatDate(date) {
  return new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function defaultTechnical() {
  return [
    { id: makeId(), title: 'Website platform', detail: 'Choose an appropriate platform based on the confirmed features and project complexity.', status: 'Needs decision' },
    { id: makeId(), title: 'Hosting and domain', detail: 'Confirm hosting provider, domain ownership and deployment responsibilities.', status: 'Needs decision' },
    { id: makeId(), title: 'Data and privacy', detail: 'Review whether the project collects personal information and what protection is needed.', status: 'Developer review' },
    { id: makeId(), title: 'Third-party integrations', detail: 'Confirm whether external services are required for ordering, payments or communication.', status: 'Client confirmation' },
  ]
}

function findEvidence(request, phrase) {
  const idx = request.toLowerCase().indexOf(String(phrase).toLowerCase())
  if (idx === -1) return null
  return { text: request.slice(idx, idx + phrase.length), start: idx, end: idx + phrase.length }
}

function analyseRequest(request) {
  const text = request.toLowerCase()
  const requirements = []

  const add = (name, status, evidence, reason) => {
    // Evidence must be found in the client's own words, or it cannot be Confirmed
    const found = evidence ? findEvidence(request, evidence) : null
    const verified = Boolean(found)
    const downgrade = status === 'confirmed' && !verified

    requirements.push({
      id: makeId(),
      name,
      status: downgrade ? 'unclear' : status,
      evidence: found ? found.text : (evidence || ''),
      evidenceVerified: verified,
      evidenceStart: found ? found.start : null,
      evidenceEnd: found ? found.end : null,
      reason: downgrade
        ? `${reason} The exact wording could not be matched to the request, so this needs client confirmation.`
        : reason,
      notes: '',
    })
  }

  if (text.includes('website')) {
    add('Website development', 'confirmed', 'website',
      'The client explicitly requested a website.')
  } else if (text.includes('app') || text.includes('application')) {
    add('Application development', 'confirmed',
      text.includes('application') ? 'application' : 'app',
      'The client explicitly mentioned an application.')
  }

  const timeline = request.match(/(?:in|within|by)\s+\d+\s*(?:days?|weeks?|months?)/i)
  if (timeline) {
    add('Project timeline', 'confirmed', timeline[0],
      'A delivery period is explicitly mentioned in the request.')
  }

  if (text.includes('modern') || text.includes('minimal') || text.includes('professional')) {
    const word = ['modern', 'minimal', 'professional'].find(w => text.includes(w))
    add('Visual style', 'unclear', word,
      `The client used the word "${word}", but the exact visual direction is not defined.`)
  }

  if (text.includes('online order') || text.includes('order online')) {
    add('Online ordering', 'confirmed',
      request.match(/.{0,20}(?:online order|order online).{0,25}/i)?.[0]?.trim() || 'online ordering',
      'Online ordering is explicitly mentioned. The ordering process still needs clarification.')
  }

  if (text.includes('whatsapp')) {
    add('WhatsApp ordering or contact', 'confirmed',
      request.match(/.{0,20}whatsapp.{0,25}/i)?.[0]?.trim() || 'WhatsApp',
      'WhatsApp is explicitly mentioned, but the required integration method is unclear.')
  }

  if (text.includes('booking') || text.includes('appointment')) {
    add('Booking functionality', 'confirmed',
      text.includes('appointment') ? 'appointment' : 'booking',
      'The client explicitly mentioned booking or appointments.')
  }

  if (text.includes('payment') || text.includes('pay online')) {
    add('Online payment', 'confirmed',
      text.includes('payment') ? 'payment' : 'pay online',
      'Payment functionality is explicitly mentioned. Accepted payment methods are not specified.')
  }

  if (text.includes('login') || text.includes('sign in')) {
    add('User login', 'confirmed',
      text.includes('login') ? 'login' : 'sign in',
      'The client explicitly mentioned a login or sign-in feature.')
  }

  if (text.includes('admin')) {
    add('Admin functionality', 'confirmed', 'admin',
      'Admin functionality is explicitly mentioned, but its exact responsibilities need clarification.')
  }

  if (text.includes('mobile') || text.includes('responsive')) {
    add('Mobile compatibility', 'confirmed',
      text.includes('responsive') ? 'responsive' : 'mobile',
      'Mobile support is explicitly mentioned.')
  }

  if (text.includes('coffee shop')) {
    add('Coffee shop business context', 'confirmed', 'coffee shop',
      'The type of business is explicitly identified.')
  }

  if (!requirements.some(item => item.name === 'Visual style')) {
    add('Visual style', 'missing', null,
      'The client has not specified a visual direction or design preference.')
  }

  if (!requirements.some(item => item.name === 'Online payment')) {
    add('Payment methods', 'missing', null,
      'The client has not specified whether online payments are needed or which methods to support.')
  }

  if (!requirements.some(item => item.name === 'Mobile compatibility')) {
    add('Mobile compatibility', 'missing', null,
      'The client has not explicitly discussed mobile or responsive behaviour.')
  }

  if (!requirements.some(item => item.name === 'Online ordering')) {
    add('Ordering or enquiry process', 'missing', null,
      'The client has not explained how visitors should place orders or contact the business.')
  }

  return requirements
}

function makeQuestions(requirements) {
  return requirements
    .filter(item => item.status === 'unclear' || item.status === 'missing')
    .map(item => ({
      id: makeId(),
      requirementId: item.id,
      requirement: item.name,
      priority: item.status === 'missing' ? 'Important' : 'Clarify',
      status: 'Not Asked',
      question: item.name === 'Visual style'
        ? 'Could you share a few examples of websites or designs you like? What kind of visual style are you expecting?'
        : item.name === 'Payment methods'
          ? 'Do you want customers to pay online? If yes, which payment methods would you like to support?'
          : item.name === 'Mobile compatibility'
            ? 'Should the website be fully responsive and work on mobile phones and tablets?'
            : item.name === 'Ordering or enquiry process'
              ? 'How should customers place orders or make enquiries through the website?'
              : `Could you clarify your expectations for ${item.name.toLowerCase()}?`,
      response: '',
    }))
}

function WorkspaceApp({ onSignOut, userEmail, isReadOnly = false }) {
  const [projects, setProjects] = useState([])
  const [cloudProjectIds, setCloudProjectIds] = useState([])
  const [projectsLoaded, setProjectsLoaded] = useState(false)
  const [activePage, setActivePage] = useState('Dashboard')
  const [activeProjectId, setActiveProjectId] = useState(null)
  const [projectName, setProjectName] = useState('')
  const [clientName, setClientName] = useState('')
  const [clientEmail, setClientEmail] = useState('')
  const [request, setRequest] = useState('')
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState('')

  const activeProject = projects.find(p => p.id === activeProjectId)
  const [decisions, setDecisions] = useState([])
  const [decisionNotice, setDecisionNotice] = useState('')

  useEffect(() => {
    if (!activeProjectId) {
      setDecisions([])
      return
    }
    let active = true
    supabase
      .from('requirement_decisions')
      .select('*')
      .eq('project_id', activeProjectId)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!active) return
        if (error) {
          setDecisionNotice('Could not load decision history.')
          setDecisions([])
        } else {
          setDecisions(data || [])
        }
      })
    return () => {
      active = false
    }
  }, [activeProjectId])

  const recordDecision = async (item, newStatus, responseText) => {
    if (!activeProject || isReadOnly) return
    if (!responseText.trim()) {
      setDecisionNotice('Enter the client response before deciding.')
      return
    }
    const { data, error } = await supabase
      .from('requirement_decisions')
      .insert({
        project_id: activeProject.id,
        requirement_id: String(item.id),
        requirement_name: item.name,
        previous_status: item.status,
        new_status: newStatus,
        client_response: responseText.trim(),
        decided_by_email: userEmail,
      })
      .select()
      .single()

    if (error) {
      setDecisionNotice('Decision not saved: ' + error.message)
      return
    }
    setDecisions(prev => [data, ...prev])
    updateRequirement(item.id, { status: newStatus })
    setDecisionNotice('')
  }

 
useEffect(() => {
  let active = true

  const loadCloudProjects = async () => {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .order('created_at', { ascending: false })

    if (!active) return

    if (error) {
      setNotice('Could not load client projects: ' + error.message)
      setProjectsLoaded(true)
      return
    }

    const rows = data || []
    let responseRows = []

    if (rows.length > 0) {
      const { data: savedResponses, error: responseError } =
        await supabase
          .from('client_responses')
          .select('*')
          .in('project_id', rows.map(row => row.id))

      if (responseError) {
        setNotice('Projects loaded, but client responses could not be loaded.')
      } else {
        responseRows = savedResponses || []
      }
    }

    if (!active) return

    const mappedProjects = rows.map(row => {
      const requirements =
        Array.isArray(row.requirements) && row.requirements.length > 0
          ? row.requirements
          : analyseRequest(row.original_request || '')

      const savedQuestions =
        Array.isArray(row.questions) && row.questions.length > 0
          ? row.questions
          : makeQuestions(requirements)

      const questions = savedQuestions.map(question => {
        const savedResponse = responseRows.find(
          response =>
            response.project_id === row.id &&
            response.question_id === question.id
        )

        return {
          ...question,
          response: savedResponse?.response || question.response || '',
          status: savedResponse?.response
            ? 'Answered'
            : question.status || 'Not Asked',
        }
      })

      return {
        id: row.id,
        name: row.name,
        client: row.client_name || '',
        request: row.original_request || '',
        createdAt: row.created_at,
        updatedAt: row.updated_at || row.created_at,
        requirements,
        questions,
        responses: [],
        technical: row.technical?.length ? row.technical : defaultTechnical(),
        deliverables: row.deliverables || [],
        briefNotes: row.brief_notes || '',
        status: row.status || 'Submitted',
      }
    })

    // Preserve older local projects only when they do not
    // already exist in Supabase.
    const localProjects = readProjects().filter(local =>
      !rows.some(row =>
        row.id === local.id ||
        (
          row.name?.trim().toLowerCase() === local.name?.trim().toLowerCase() &&
          row.original_request?.trim() === local.request?.trim() &&
          (!local.client || row.client_name === local.client)
        )
      )
    )

    setProjects([...mappedProjects, ...localProjects])

    setCloudProjectIds(rows.map(row => row.id))
    setProjectsLoaded(true)
  }

  loadCloudProjects()

  return () => {
    active = false
  }
}, [])

useEffect(() => {
  if (!projectsLoaded) return

  localStorage.setItem(STORAGE_KEY, JSON.stringify(projects))

  const saveCloudProjects = async () => {
    if (isReadOnly) return

    for (const project of projects) {
      if (!cloudProjectIds.includes(project.id)) continue

      const { error } = await supabase
        .from('projects')
        .update({
          name: project.name,
          client_name: project.client || '',
          original_request: project.request,
          requirements: project.requirements || [],
          questions: project.questions || [],
          technical: project.technical?.length ? project.technical : defaultTechnical(),
          deliverables: project.deliverables || [],
          brief_notes: project.briefNotes || '',
          status: project.status || 'In Progress',
          updated_at: new Date().toISOString(),
        })
        .eq('id', project.id)

      if (error) {
        setNotice('Could not save project changes: ' + error.message)
      }
    }
  }

  saveCloudProjects()
}, [projects, projectsLoaded, cloudProjectIds])


  const updateProject = (changes) => {
    setProjects(current => current.map(project =>
      project.id === activeProjectId ? { ...project, ...changes, updatedAt: new Date().toISOString() } : project
    ))
  }

  const openProject = (id, page = 'Requirement Analysis') => {
    setActiveProjectId(id)
    setActivePage(page)
  }



const createProject = async () => {
  if (isReadOnly) {
    setNotice('This is a read-only judge demo. Creating projects is turned off.')
    return
  }

  if (!projectName.trim() || !request.trim() || !clientEmail.trim()) {
    setNotice('Please enter the project name, client email and original client request.')
    return
  }

  setNotice('Preparing project brief...')

  try {
    const { data: clientId, error: lookupError } = await supabase
      .rpc('get_client_profile_id_by_email', {
        p_email: clientEmail.trim(),
      })

    if (lookupError) throw lookupError

    if (!clientId) {
      setNotice('No registered Client account was found with that email.')
      return
    }
const requirements = analyseRequest(request)

    const technical = [
      { id: makeId(), title: 'Website platform', detail: 'Choose an appropriate platform based on the confirmed features and project complexity.', status: 'Needs decision' },
      { id: makeId(), title: 'Hosting and domain', detail: 'Confirm hosting provider, domain ownership and deployment responsibilities.', status: 'Needs decision' },
      { id: makeId(), title: 'Data and privacy', detail: 'Review whether the project collects personal information and what protection is needed.', status: 'Developer review' },
      { id: makeId(), title: 'Third-party integrations', detail: 'Confirm whether external services are required for ordering, payments or communication.', status: 'Client confirmation' },
    ]

    const deliverables = [
      { id: makeId(), title: 'Project structure and initial setup', done: false },
      { id: makeId(), title: 'Design and page layouts', done: false },
      { id: makeId(), title: 'Development of confirmed features', done: false },
      { id: makeId(), title: 'Testing and review', done: false },
      { id: makeId(), title: 'Deployment and handover', done: false },
    ]

    // Look for an existing client submission first
    const { data: matchingProjects, error: searchError } = await supabase
      .from('projects')
      .select('*')
      .eq('client_id', clientId)
      .eq('name', projectName.trim())
      .eq('original_request', request.trim())
      .order('created_at', { ascending: true })

    if (searchError) throw searchError

    // Prefer the original Submitted record
    const existingProject =
  matchingProjects?.find(item => item.status === 'Submitted') ||
  matchingProjects?.[0]

// Generate questions while preserving existing question IDs.
const generatedQuestions = makeQuestions(requirements)

const previousQuestions = existingProject?.questions || []

const questions = generatedQuestions.map(newQuestion => {
  const matchingQuestion = previousQuestions.find(
    oldQuestion =>
      oldQuestion.requirement === newQuestion.requirement
  )

  return matchingQuestion
    ? {
        ...newQuestion,
        id: matchingQuestion.id,
        response: matchingQuestion.response || '',
        status: matchingQuestion.status || newQuestion.status,
      }
    : newQuestion
})

let savedProject

    if (existingProject) {
      // Update the existing record instead of creating another
      const { data, error } = await supabase
        .from('projects')
        .update({
          client_name: clientName.trim(),
          requirements,
          questions,
          technical,
          deliverables,
          brief_notes: '',
          status: 'In Progress',
          updated_at: new Date().toISOString(),
        })
        .eq('id', existingProject.id)
        .select()
        .single()

      if (error) throw error

      savedProject = data
    } else {
      // Create a new record only when no matching project exists
      const { data, error } = await supabase
        .from('projects')
        .insert({
          client_id: clientId,
          name: projectName.trim(),
          client_name: clientName.trim(),
          original_request: request.trim(),
          requirements,
          questions,
          technical,
          deliverables,
          brief_notes: '',
          status: 'In Progress',
        })
        .select()
        .single()

      if (error) throw error

      savedProject = data
    }

    const project = {
      id: savedProject.id,
      name: savedProject.name,
      client: savedProject.client_name || '',
      request: savedProject.original_request,
      createdAt: savedProject.created_at,
      updatedAt: savedProject.updated_at,
      requirements: savedProject.requirements || [],
      questions: savedProject.questions || [],
      responses:
        projects.find(item => item.id === savedProject.id)?.responses || [],
      technical: savedProject.technical || [],
      deliverables: savedProject.deliverables || [],
      briefNotes: savedProject.brief_notes || '',
      status: savedProject.status,
    }

    setProjects(current => [
      project,
      ...current.filter(item =>
        item.id !== savedProject.id &&
        !(item.name === project.name && item.request === project.request)
      ),
    ])

    setCloudProjectIds(current =>
      current.includes(project.id) ? current : [...current, project.id]
    )

    setActiveProjectId(project.id)

    setProjectName('')
    setClientName('')
    setClientEmail('')
    setRequest('')

    setNotice(
      existingProject
        ? 'Existing client project updated successfully.'
        : 'New project successfully created and saved to Supabase.'
    )

    setActivePage('Requirement Analysis')

  } catch (error) {
    console.error('Project creation error:', error)
    setNotice('Could not prepare project: ' + error.message)
  }
}



  const updateRequirement = (id, changes) => {
    if (!activeProject) return
    updateProject({
      requirements: activeProject.requirements.map(item =>
        item.id === id ? { ...item, ...changes } : item
      ),
    })
  }

  const updateQuestion = (id, changes) => {
    if (!activeProject) return
    updateProject({
      questions: activeProject.questions.map(item =>
        item.id === id ? { ...item, ...changes } : item
      ),
    })
  }

  const updateTechnical = (id, changes) => {
    if (!activeProject) return
    updateProject({
      technical: activeProject.technical.map(item =>
        item.id === id ? { ...item, ...changes } : item
      ),
    })
  }

  const updateDeliverable = (id, changes) => {
    if (!activeProject) return
    updateProject({
      deliverables: activeProject.deliverables.map(item =>
        item.id === id ? { ...item, ...changes } : item
      ),
    })
  }

  const copyText = async (value) => {
    try {
      await navigator.clipboard.writeText(value)
      setNotice('Copied to clipboard.')
    } catch {
      setNotice('Copy was not available in this browser.')
    }
  }

  const briefText = useMemo(() => {
    if (!activeProject) return ''
    const confirmed = activeProject.requirements.filter(r => r.status === 'confirmed')
    const unresolved = activeProject.requirements.filter(r => r.status !== 'confirmed')
    return [
      `PROJECT BRIEF: ${activeProject.name}`,
      activeProject.client ? `Client: ${activeProject.client}` : '',
      '',
      '1. PROJECT OVERVIEW',
      activeProject.name,
      '',
      '2. ORIGINAL CLIENT REQUEST',
      activeProject.request,
      '',
      '3. CONFIRMED REQUIREMENTS',
      ...confirmed.map(r => `- ${r.name}: ${r.evidence || 'Client-confirmed'} (${r.reason})`),
      '',
      '4. UNRESOLVED REQUIREMENTS',
      ...unresolved.map(r => `- ${r.name} [${r.status}]: ${r.reason}`),
      '',
      '5. CLARIFICATION QUESTIONS',
      ...activeProject.questions.map(q => `- ${q.question} [${q.status}]`),
      '',
      '6. TECHNICAL CONSIDERATIONS',
      ...activeProject.technical.map(t => `- ${t.title}: ${t.detail} [${t.status}]`),
      '',
      '7. PROPOSED DELIVERABLES — TO BE REVIEWED',
      ...activeProject.deliverables.map(d => `- [${d.done ? 'x' : ' '}] ${d.title}`),
      '',
      '8. ADDITIONAL NOTES',
      activeProject.briefNotes || 'No additional notes.',
      '',
      'Important: Suggestions and proposed deliverables are not confirmed client requirements unless explicitly approved by the client.',
    ].filter(line => line !== undefined).join('\n')
  }, [activeProject])

  const stats = {
    total: projects.length,
    inProgress: projects.filter(p => p.status === 'In Progress').length,
    waiting: projects.filter(p => p.questions.some(q => q.status === 'Asked')).length,
  }

  const filteredProjects = projects.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    (p.client || '').toLowerCase().includes(search.toLowerCase())
  )

  const goTo = (page) => {
    setNotice('')
    if (page === 'New Project') {
      setProjectName('')
      setClientName('')
       setClientEmail('')
      setRequest('')
    }
    setActivePage(page)
  }

  const pageNeedsProject = [
    'Requirement Analysis', 'Technical Review', 'Clarification Questions',
    'Client Responses', 'Final Project Brief',
  ].includes(activePage)

  const currentProjectPage = pageNeedsProject && !activeProject

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">B</div>
          <div>
            <div className="brand-name">BriefReady</div>
            <div className="brand-caption">PROJECT CLARITY WORKSPACE</div>
          </div>
        </div>

        <div className="sidebar-content">
          {navigation.map(group => (
            <div className="nav-group" key={group.section}>
              <div className="nav-heading">{group.section}</div>
              {group.items.map(([label, symbol]) => (
                <button
                  key={label}
                  className={`nav-item ${activePage === label ? 'active' : ''}`}
                  onClick={() => goTo(label)}
                >
                  <span className="nav-symbol">{symbol}</span>
                  <span>{label}</span>
                </button>
              ))}
            </div>
          ))}
        </div>

        <div className="sidebar-bottom">
          <div className="principle-mark">“</div>
          <p>Suggestions are not requirements.</p>
          <span>Every confirmed item needs evidence or client confirmation.</span>
          <div className="sidebar-version">BRIEFREADY · PROTOTYPE</div>
        </div>
      </aside>

      <main className={isReadOnly ? 'main-area read-only' : 'main-area'}>
        <header className="topbar">
          <div className="breadcrumb">BriefReady <span>/</span> {activePage}</div>
          <div className="topbar-right">
  <span className="save-indicator"><i /> Signed in: {userEmail}</span>
  <button className="text-button" onClick={onSignOut}>
    Sign out
  </button>
  <div className="avatar">B</div>
</div>
        </header>

        <div className="page-content">
          {isReadOnly && (
            <>
              <style>{'.read-only input, .read-only textarea, .read-only select { pointer-events: none; }'}</style>
              <div className="notice">
                Read-only judge demo: you can view the Restaurant Website Demo project, but changes are not saved.
              </div>
            </>
          )}

          {notice && (
            <div className="notice">
              <span>{notice}</span>
              <button onClick={() => setNotice('')} aria-label="Dismiss">×</button>
            </div>
          )}

          {activePage === 'Dashboard' && (
            <>
              <div className="page-intro">
                <div>
                  <div className="eyebrow">YOUR WORKSPACE</div>
                  <h1>Project overview</h1>
                  <p>Turn unclear client requests into structured, reviewable project briefs.</p>
                </div>
                <button className="button button-primary" onClick={() => goTo('New Project')}>＋ New project</button>
              </div>

              <div className="stat-grid">
                <div className="stat-card">
                  <span className="stat-label">TOTAL PROJECTS</span>
                  <strong>{stats.total}</strong>
                  <span className="stat-foot">Saved in this browser</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">IN PROGRESS</span>
                  <strong>{stats.inProgress}</strong>
                  <span className="stat-foot">Projects being prepared</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">AWAITING CLIENT</span>
                  <strong>{stats.waiting}</strong>
                  <span className="stat-foot">Questions marked as asked</span>
                </div>
              </div>

              <section className="section-block">
                <div className="section-heading">
                  <div>
                    <div className="eyebrow">RECENT ACTIVITY</div>
                    <h2>Recent projects</h2>
                  </div>
                  <button className="text-button" onClick={() => goTo('My Projects')}>View all projects →</button>
                </div>
                {projects.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">▤</div>
                    <h3>Your workspace is ready</h3>
                    <p>Start with a client's original message. BriefReady will help organise what is clear and what still needs a decision.</p>
                    <button className="button button-primary" onClick={() => goTo('New Project')}>Create your first project</button>
                  </div>
                ) : (
                  <ProjectTable projects={projects.slice(0, 5)} openProject={openProject} />
                )}
              </section>

              <section className="workflow-panel">
                <div>
                  <div className="eyebrow">THE BRIEFREADY METHOD</div>
                  <h2>From request to clarity</h2>
                  <p>Keep the client's words, evidence and decisions connected throughout the process.</p>
                </div>
                <div className="workflow-steps">
                  <div><span>01</span><strong>Identify</strong><small>Separate confirmed, unclear and missing details.</small></div>
                  <div><span>02</span><strong>Clarify</strong><small>Prepare questions and record actual responses.</small></div>
                  <div><span>03</span><strong>Confirm</strong><small>Build a brief that distinguishes facts from proposals.</small></div>
                </div>
              </section>
            </>
          )}

          {activePage === 'New Project' && (
            <>
              <PageTitle eyebrow="WORKSPACE / NEW" title="Create a project" description="Start with the client's original words. Keep the request intact before analysing it." />
              <div className="form-panel">
                <div className="form-section-title"><span>01</span><div><h2>Project details</h2><p>A few details to identify this project.</p></div></div>
                <div className="form-grid">
  <label>Project name <em>Required</em>
    <input
      value={projectName}
      onChange={e => setProjectName(e.target.value)}
      placeholder="e.g. Coffee Shop Website"
    />
  </label>

  <label>Client name <em>Optional</em>
    <input
      value={clientName}
      onChange={e => setClientName(e.target.value)}
      placeholder="Enter client or business name"
    />
  </label>

  <label>Client email <em>Required</em>
    <input
      type="email"
      value={clientEmail}
      onChange={e => setClientEmail(e.target.value)}
      placeholder="Enter registered client email"
    />
  </label>
</div>
                <div className="form-section-title request-title"><span>02</span><div><h2>Original client request</h2><p>Paste the client's message without rewriting or filling in missing details.</p></div></div>
                <label className="full-label">Client's message <em>Required</em>
                  <textarea className="request-textarea" value={request} onChange={e => setRequest(e.target.value)} placeholder="Paste the client's original request here..." />
                </label>
                <div className="textarea-footer"><span>{request.length} characters</span><button className="text-button" onClick={() => setRequest('I want a coffee shop website in 2 weeks. It should look modern and allow customers to order online. I also want WhatsApp ordering.')}>Load example request</button></div>
                <div className="form-footer">
                  <p><strong>Evidence first.</strong> The original request will be preserved and used as the source for the analysis.</p>
                  <button className="button button-primary" onClick={createProject}>Prepare my brief <span>→</span></button>
                </div>
              </div>
            </>
          )}

          {activePage === 'My Projects' && (
            <>
              <PageTitle eyebrow="WORKSPACE / PROJECTS" title="My projects" description="Find and reopen your saved project work." action={<button className="button button-primary" onClick={() => goTo('New Project')}>＋ New project</button>} />
              <div className="toolbar"><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search projects or clients..." /></div>
              {filteredProjects.length ? <ProjectTable projects={filteredProjects} openProject={openProject} /> : <div className="empty-state"><h3>No projects found</h3><p>Create a project or try a different search.</p></div>}
            </>
          )}

          {currentProjectPage && (
            <div className="empty-state">
              <div className="empty-icon">▤</div>
              <h3>Select a project first</h3>
              <p>Create a new project or open an existing one to continue this workflow.</p>
              <button className="button button-primary" onClick={() => goTo('New Project')}>Create a project</button>
            </div>
          )}

         
{activePage === 'Requirement Analysis' && activeProject && (
  <>
    <ProjectHeader project={activeProject} page="Requirement Analysis" />

    <div className="analysis-intro">
      <div>
        <div className="eyebrow">STEP 01 / IDENTIFY</div>
        <h1>Understand the request.</h1>
        <p>See what the client has confirmed and what still needs attention.</p>
      </div>
      <span className="analysis-project-name">{activeProject.name}</span>
    </div>

    <div className="source-panel">
      <div className="source-heading">
        <span className="eyebrow">ORIGINAL CLIENT REQUEST</span>
        <span className="source-lock">Preserved source</span>
      </div>
      <p>{activeProject.request}</p>
    </div>

    <div className="analysis-summary">
      <div className="summary-item confirmed-summary">
        <span>CONFIRMED</span>
        <strong>{activeProject.requirements.filter(r => r.status === 'confirmed').length}</strong>
      </div>
      <div className="summary-item unclear-summary">
        <span>UNCLEAR</span>
        <strong>{activeProject.requirements.filter(r => r.status === 'unclear').length}</strong>
      </div>
      <div className="summary-item missing-summary">
        <span>MISSING</span>
        <strong>{activeProject.requirements.filter(r => r.status === 'missing').length}</strong>
      </div>
    </div>

    {decisionNotice && <div className="notice">{decisionNotice}</div>}
    <div className="analysis-list-heading">
      <div>
        <h2>Requirement breakdown</h2>
        <p>Expand an item to view its evidence and make changes.</p>
      </div>
      <span>{activeProject.requirements.length} items identified</span>
    </div>

    {[
      { status: 'confirmed', title: 'Confirmed requirements', subtitle: 'Explicitly stated in the client request' },
      { status: 'unclear', title: 'Needs clarification', subtitle: 'Mentioned, but the exact expectation is unclear' },
      { status: 'missing', title: 'Missing information', subtitle: 'Not specified in the original request' },
    ].map(group => {
      const items = activeProject.requirements.filter(
        item => item.status === group.status
      )

      return (
        <section className="analysis-group" key={group.status}>
          <div className={`analysis-group-heading ${group.status}`}>
            <div>
              <h3>{group.title}</h3>
              <p>{group.subtitle}</p>
            </div>
            <span>{items.length}</span>
          </div>

          {items.length === 0 ? (
            <div className="group-empty">No requirements in this category.</div>
          ) : (
            <div className="compact-requirements">
              {items.map(item => (
                <details className="requirement-accordion" key={item.id}>
                  <summary>
                    <span className={`requirement-dot ${item.status}`} />
                    <span className="compact-requirement-name">{item.name}</span>
                    <span className={`status-badge ${item.status}`}>
                      {item.status}
                    </span>
                    <span className="expand-indicator">+</span>
                  </summary>

                  <div className="requirement-expanded">
                    <p>{item.reason}</p>

                    {item.evidence ? (
                      <div className="evidence">
                        <span>CLIENT WORDING</span>
                        “{item.evidence}”
                      </div>
                    ) : (
                      <div className="no-evidence">
                        No supporting phrase found in the original request.
                      </div>
                    )}

                    {!isReadOnly && <DecisionBox item={item} onDecide={recordDecision} />}
                    {decisions.some(d => d.requirement_id === String(item.id)) && (
                      <div className="decision-history">
                        <span className="eyebrow">DECISION HISTORY</span>
                        {decisions.filter(d => d.requirement_id === String(item.id)).map(d => (
                          <p key={d.id}>
                            {new Date(d.created_at).toLocaleString('en-GB')} · {d.previous_status} → {d.new_status} · “{d.client_response}” · {d.decided_by_email}
                          </p>
                        ))}
                      </div>
                    )}

                    <div className="requirement-edit-grid">
                      <label>
                        Classification
                        <select
                          value={item.status}
                          onChange={e => updateRequirement(item.id, {
                            status: e.target.value
                          })}
                        >
                          <option value="confirmed">Confirmed</option>
                          <option value="unclear">Unclear</option>
                          <option value="missing">Missing</option>
                        </select>
                      </label>

                      <label>
                        Review notes
                        <input
                          value={item.notes || ''}
                          onChange={e => updateRequirement(item.id, {
                            notes: e.target.value
                          })}
                          placeholder="Add an optional note..."
                        />
                      </label>
                    </div>
                  </div>
                </details>
              ))}
            </div>
          )}
        </section>
      )
    })}

    <div className="analysis-principle">
      <strong>Evidence comes first.</strong>
      A feature is only confirmed when the client explicitly requests it
      or confirms it. Technical suggestions and assumptions must remain separate.
    </div>

    <div className="bottom-actions">
      <button
        className="button button-secondary"
        onClick={() => goTo('My Projects')}
      >
        My projects
      </button>
      <button
        className="button button-primary"
        onClick={() => goTo('Technical Review')}
      >
        Continue to technical review →
      </button>
    </div>
  </>
)}


          {activePage === 'Technical Review' && activeProject && (
            <>
              <ProjectHeader project={activeProject} page="Technical Review" />
              <PageTitle eyebrow="PROJECT WORKFLOW / REVIEW" title="Technical considerations" description="These are review points, not confirmed client requirements or a professional security audit." />
              <div className="notice neutral">Review each consideration with the developer and client. Update its status as decisions are made.</div>
              <div className="requirement-list">
                {activeProject.technical.map(item => (
                  <div className="technical-card" key={item.id}>
                    <div><h3>{item.title}</h3><p>{item.detail}</p></div>
                    <label>Status<select value={item.status} onChange={e => updateTechnical(item.id, { status: e.target.value })}><option>Needs decision</option><option>Potential risk</option><option>Client confirmation</option><option>Developer review</option><option>Reviewed</option></select></label>
                  </div>
                ))}
              </div>
              <div className="info-note"><strong>Reminder:</strong> Do not add a platform, database, payment gateway or integration to the confirmed scope unless there is supporting evidence or client approval.</div>
              <div className="bottom-actions"><button className="button button-secondary" onClick={() => goTo('Requirement Analysis')}>← Back to analysis</button><button className="button button-primary" onClick={() => goTo('Clarification Questions')}>Review questions →</button></div>
            </>
          )}

          {activePage === 'Clarification Questions' && activeProject && (
            <>
              <ProjectHeader project={activeProject} page="Clarification Questions" />
              <PageTitle eyebrow="PROJECT WORKFLOW / CLARIFY" title="Questions for the client" description="Questions are based on unclear or missing details. Review them before sending." action={<button className="button button-secondary" onClick={() => copyText(activeProject.questions.map(q => q.question).join('\n\n'))}>Copy all questions</button>} />
              {activeProject.questions.length === 0 ? <div className="empty-state"><h3>No open questions</h3><p>There are no unclear or missing requirements in the current analysis.</p></div> : (
                <div className="question-list">
                  {activeProject.questions.map(q => (
                    <div className="question-card" key={q.id}>
                      <div className="question-meta"><span className="priority">{q.priority}</span><span>Related to: {q.requirement}</span></div>
                      <textarea value={q.question} onChange={e => updateQuestion(q.id, { question: e.target.value })} />
                      <div className="question-footer"><label>Question status<select value={q.status} onChange={e => updateQuestion(q.id, { status: e.target.value })}><option>Not Asked</option><option>Asked</option><option>Answered</option><option>Not Decided</option><option>Deferred</option></select></label><button className="text-button" onClick={() => copyText(q.question)}>Copy question</button></div>
                    </div>
                  ))}
                </div>
              )}
              <div className="info-note">BriefReady does not send these questions automatically. Copy and send them through your usual communication channel, then record the client's actual response.</div>
              <div className="bottom-actions"><button className="button button-secondary" onClick={() => goTo('Technical Review')}>← Back</button><button className="button button-primary" onClick={() => goTo('Client Responses')}>Record client responses →</button></div>
            </>
          )}

          {activePage === 'Client Responses' && activeProject && (
            <>
              <ProjectHeader project={activeProject} page="Client Responses" />
              <PageTitle eyebrow="PROJECT WORKFLOW / CONFIRM" title="Client responses" description="Record what the client actually says. A response should never be invented or assumed." />
              {activeProject.questions.length === 0 ? <div className="empty-state"><h3>No questions to track</h3><p>There are currently no clarification questions for this project.</p></div> : activeProject.questions.map(q => (
                <div className="response-card" key={q.id}>
                  <div className="response-question"><span className="eyebrow">QUESTION</span><p>{q.question}</p></div>
                  <label>Client's actual response<textarea value={q.response || ''} onChange={e => updateQuestion(q.id, { response: e.target.value, status: e.target.value.trim() ? 'Answered' : q.status })} placeholder="Enter the client's response here. Leave blank until the client has replied." /></label>
                  <div className="response-footer"><label>Decision status<select value={q.status} onChange={e => updateQuestion(q.id, { status: e.target.value })}><option>Not Asked</option><option>Asked</option><option>Answered</option><option>Not Decided</option><option>Deferred</option></select></label><span className="response-hint">Only record a real client response.</span></div>
                </div>
              ))}
              <div className="bottom-actions"><button className="button button-secondary" onClick={() => goTo('Clarification Questions')}>← Back to questions</button><button className="button button-primary" onClick={() => goTo('Final Project Brief')}>Prepare final brief →</button></div>
            </>
          )}

          {activePage === 'Final Project Brief' && activeProject && (
            <>
              <ProjectHeader project={activeProject} page="Final Project Brief" />
              <PageTitle eyebrow="PROJECT WORKFLOW / OUTPUT" title="Project brief" description="Review and edit the working brief. Proposed items remain separate from confirmed scope." action={<div className="brief-actions"><button className="button button-primary" onClick={() => copyText(briefText)}>Copy complete brief</button><button className="button button-secondary" onClick={() => window.print()}>Download PDF</button></div>} />
              {(() => {
                const open = activeProject.requirements.filter(r => r.status !== 'confirmed').length
                const pending = activeProject.questions.filter(q => !q.response).length
                return open || pending ? (
                  <div className="brief-readiness">
                    Not ready for final review: {open} requirement{open === 1 ? '' : 's'} unresolved and {pending} question{pending === 1 ? '' : 's'} without a client response. You can still export this draft; the PDF marks these items.
                  </div>
                ) : (
                  <div className="brief-readiness ready">All requirements are confirmed and every question has a response.</div>
                )
              })()}
              <div className="brief-document">
                <div className="brief-topline"><span>BRIEFREADY</span><span>PROJECT DOCUMENT · Generated {new Date().toLocaleDateString('en-GB')}</span></div>
                <h2>{activeProject.name}</h2>
                {activeProject.client && <p className="brief-client">Prepared for {activeProject.client}</p>}
                <div className="brief-section"><h3>01 / Project overview</h3><p>{activeProject.name}</p></div>
                <div className="brief-section"><h3>02 / Original client request</h3><blockquote>{activeProject.request}</blockquote></div>
                <div className="brief-section"><h3>03 / Confirmed requirements</h3>
                  {activeProject.requirements.filter(r => r.status === 'confirmed').length ? activeProject.requirements.filter(r => r.status === 'confirmed').map(r => <div className="brief-item" key={r.id}><strong>{r.name}</strong><p>{r.reason}</p><small>Evidence: {r.evidence || 'Requires manual evidence review'}</small></div>) : <p>No confirmed requirements have been reviewed yet.</p>}
                </div>
                <div className="brief-section"><h3>04 / Unresolved requirements</h3>
                  {activeProject.requirements.filter(r => r.status !== 'confirmed').map(r => <div className="brief-item" key={r.id}><strong>{r.name} · {r.status}</strong><p>{r.reason}</p></div>)}
                </div>
                <div className="brief-section"><h3>05 / Client clarification summary</h3>
                  {activeProject.questions.map(q => <div className="brief-item" key={q.id}><strong>{q.question}</strong><p>Status: {q.status}</p>{q.response && <p>Client response: {q.response}</p>}</div>)}
                </div>
                <div className="brief-section"><h3>06 / Technical considerations</h3>
                  {activeProject.technical.map(t => <div className="brief-item" key={t.id}><strong>{t.title}</strong><p>{t.detail}</p><small>{t.status}</small></div>)}
                </div>
                <div className="brief-section"><h3>07 / Proposed deliverables</h3><p className="proposed-label">PROPOSED — REVIEW AND AGREE WITH CLIENT</p>
                  {activeProject.deliverables.map(d => <label className="deliverable" key={d.id}><input type="checkbox" checked={d.done} onChange={e => updateDeliverable(d.id, { done: e.target.checked })} /><input className="deliverable-name" value={d.title} onChange={e => updateDeliverable(d.id, { title: e.target.value })} /></label>)}
                  <button className="text-button add-deliverable" onClick={() => updateProject({ deliverables: [...activeProject.deliverables, { id: makeId(), title: 'New proposed deliverable', done: false }] })}>＋ Add deliverable</button>
                </div>
                <div className="brief-section"><h3>08 / Additional notes</h3><textarea value={activeProject.briefNotes || ''} onChange={e => updateProject({ briefNotes: e.target.value })} placeholder="Add project notes..." />
                  <p className="print-only">{activeProject.briefNotes}</p></div>
                <div className="brief-warning">A suggestion, proposed deliverable or technical consideration is not a confirmed client requirement until it has been explicitly approved.</div>
              </div>
              <div className="bottom-actions"><button className="button button-secondary" onClick={() => goTo('Client Responses')}>← Back to responses</button><button className="button button-primary" onClick={() => copyText(briefText)}>Copy brief</button></div>
            </>
          )}

          {activePage === 'Settings' && (
            <>
              <PageTitle eyebrow="PREFERENCES" title="Settings" description="Basic application information and data preferences." />
              <div className="settings-panel">
                <h2>About BriefReady</h2>
                <p>BriefReady helps organise client requests into evidence-based project briefs.</p>
                <div className="setting-row"><div><strong>Evidence-first approach</strong><p>Confirmed requirements should have original wording or explicit client confirmation.</p></div><span className="setting-tag">Always on</span></div>
                <div className="setting-row"><div><strong>Data storage</strong><p>Projects are stored in this browser using local storage. They are not synced to an account or cloud database.</p></div><span className="setting-tag">Local</span></div>
                <div className="setting-row"><div><strong>Analysis method</strong><p>This prototype uses basic text matching. Review every classification manually.</p></div><span className="setting-tag">Prototype</span></div>
                <div className="setting-row"><div><strong>Clear all project data</strong><p>This permanently removes the projects saved in this browser.</p></div><button className="button button-danger" onClick={() => { if (window.confirm('Delete all BriefReady projects saved in this browser? This cannot be undone.')) { setProjects([]); setActiveProjectId(null); setActivePage('Dashboard') } }}>Clear data</button></div>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  )
}

function DecisionBox({ item, onDecide }) {
  const [text, setText] = useState('')
  return (
    <div className="decision-box">
      <span className="eyebrow">CLIENT DECISION</span>
      <textarea
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder="Paste the client's answer for this requirement"
        rows={3}
      />
      <div className="decision-actions">
        <button className="button button-primary" onClick={() => onDecide(item, 'confirmed', text)}>Approve as confirmed</button>
        <button className="button button-secondary" onClick={() => onDecide(item, 'missing', text)}>Reject</button>
      </div>
    </div>
  )
}

function PageTitle({ eyebrow, title, description, action }) {
  return <div className="page-intro"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>
}

function ProjectHeader({ project, page }) {
  return <div className="project-context"><div><span className="eyebrow">CURRENT PROJECT</span><strong>{project.name}</strong></div><span>{page}</span></div>
}

function StatusBadge({ status }) {
  const label = status.charAt(0).toUpperCase() + status.slice(1)
  return <span className={`status-badge ${status}`}>{label}</span>
}

function ProjectTable({ projects, openProject }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>PROJECT</th><th>LAST UPDATED</th><th>REQUIREMENTS</th><th>STATUS</th><th /></tr></thead>
        <tbody>
          {projects.map(project => (
            <tr key={project.id}>
              <td><strong>{project.name}</strong><small>{project.client || 'No client name'}</small></td>
              <td>{formatDate(project.updatedAt || project.createdAt)}</td>
              <td><span className="count-confirmed">{project.requirements?.filter(r => r.status === 'confirmed').length || 0} confirmed</span><small>{project.requirements?.filter(r => r.status !== 'confirmed').length || 0} unresolved</small></td>
              <td><span className="project-status">{project.status}</span></td>
              <td><button className="text-button" onClick={() => openProject(project.id)}>Open →</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ClientWorkspace({ onSignOut, userEmail, userId }) {
  const [page, setPage] = useState('Dashboard')
  const [projects, setProjects] = useState([])
  const [activeProjectId, setActiveProjectId] = useState(null)
  const [projectName, setProjectName] = useState('')
  const [clientName, setClientName] = useState('')
  const [request, setRequest] = useState('')
  const [responses, setResponses] = useState([])
  const [responseDrafts, setResponseDrafts] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const activeProject = projects.find(p => p.id === activeProjectId)

  const loadProjects = async () => {
    setLoading(true)
    setError('')

    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('client_id', userId)
      .order('created_at', { ascending: false })

    if (error) {
      setError('Could not load your projects: ' + error.message)
    } else {
      setProjects(data || [])
    }

    setLoading(false)
  }

  useEffect(() => {
    loadProjects()
  }, [userId])

  useEffect(() => {
    const loadResponses = async () => {
      if (!activeProjectId) {
        setResponses([])
        setResponseDrafts({})
        return
      }

      const { data, error } = await supabase
        .from('client_responses')
        .select('*')
        .eq('project_id', activeProjectId)

      if (error) {
        setError('Could not load responses: ' + error.message)
        return
      }

      setResponses(data || [])

      const drafts = {}
      ;(data || []).forEach(item => {
        drafts[item.question_id] = item.response
      })
      setResponseDrafts(drafts)
    }

    loadResponses()
  }, [activeProjectId])

  const createClientProject = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')

    const { data, error } = await supabase
      .from('projects')
      .insert({
        client_id: userId,
        name: projectName.trim(),
        client_name: clientName.trim(),
        original_request: request.trim(),
        status: 'Submitted',
      })
      .select()
      .single()

    setSaving(false)

    if (error) {
      setError('Could not submit your project: ' + error.message)
      return
    }

    setProjects(current => [data, ...current])
    setActiveProjectId(data.id)
    setProjectName('')
    setClientName('')
    setRequest('')
    setPage('My Projects')
    setNotice('Your project request has been submitted successfully.')
  }

  const saveResponse = async (question) => {
    const answer = (responseDrafts[question.id] || '').trim()

    if (!answer) {
      setError('Please enter your response before saving.')
      return
    }

    setSaving(true)
    setError('')
    setNotice('')

    const { error } = await supabase
      .from('client_responses')
      .upsert({
        project_id: activeProject.id,
        client_id: userId,
        question_id: question.id,
        response: answer,
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'project_id,question_id',
      })

    setSaving(false)

    if (error) {
      setError('Could not save your response: ' + error.message)
      return
    }

    setNotice('Your response has been saved.')
    const { data } = await supabase
      .from('client_responses')
      .select('*')
      .eq('project_id', activeProject.id)

    if (data) setResponses(data)
  }

  const openProject = (id) => {
    setActiveProjectId(id)
    setPage('Project Details')
    setError('')
    setNotice('')
  }

  const questions = activeProject?.questions || []

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">B</div>
          <div>
            <div className="brand-name">BriefReady</div>
            <div className="brand-caption">CLIENT WORKSPACE</div>
          </div>
        </div>

        <div className="sidebar-content">
          <div className="nav-group">
            <div className="nav-heading">MY WORKSPACE</div>
            {[
              ['Dashboard', '⌂'],
              ['Submit a Project', '+'],
              ['My Projects', '▤'],
            ].map(([label, symbol]) => (
              <button
                key={label}
                className={`nav-item ${page === label ? 'active' : ''}`}
                onClick={() => {
                  setPage(label)
                  setNotice('')
                  setError('')
                }}
              >
                <span className="nav-symbol">{symbol}</span>
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="sidebar-bottom">
          <div className="principle-mark">“</div>
          <p>Your requirements matter.</p>
          <span>Review questions and share your decisions clearly.</span>
          <div className="sidebar-version">BRIEFREADY · CLIENT</div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            BriefReady <span>/</span> {page}
          </div>
          <div className="topbar-right">
            <span className="save-indicator">
              <i /> Signed in: {userEmail}
            </span>
            <button className="text-button" onClick={onSignOut}>
              Sign out
            </button>
            <div className="avatar">C</div>
          </div>
        </header>

        <div className="page-content">
          {notice && (
            <div className="notice">
              <span>{notice}</span>
              <button onClick={() => setNotice('')}>×</button>
            </div>
          )}

          {error && (
            <div className="notice">
              <span>{error}</span>
              <button onClick={() => setError('')}>×</button>
            </div>
          )}

          {page === 'Dashboard' && (
            <>
              <PageTitle
                eyebrow="CLIENT WORKSPACE"
                title="Welcome to BriefReady"
                description="Submit your project requirements and keep track of questions and decisions."
                action={
                  <button
                    className="button button-primary"
                    onClick={() => setPage('Submit a Project')}
                  >
                    + Submit a project
                  </button>
                }
              />

              <div className="stat-grid">
                <div className="stat-card">
                  <span className="stat-label">MY PROJECTS</span>
                  <strong>{projects.length}</strong>
                  <span className="stat-foot">Projects submitted</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">AWAITING REVIEW</span>
                  <strong>
                    {projects.filter(p => p.status === 'Submitted').length}
                  </strong>
                  <span className="stat-foot">Submitted to the team</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">RESPONSES SAVED</span>
                  <strong>{responses.length}</strong>
                  <span className="stat-foot">For the selected project</span>
                </div>
              </div>

              <section className="section-block">
                <div className="section-heading">
                  <div>
                    <div className="eyebrow">YOUR PROJECTS</div>
                    <h2>Recent submissions</h2>
                  </div>
                  <button
                    className="text-button"
                    onClick={() => setPage('My Projects')}
                  >
                    View all →
                  </button>
                </div>

                {loading ? (
                  <p>Loading your projects...</p>
                ) : projects.length === 0 ? (
                  <div className="empty-state">
                    <h3>No projects submitted yet</h3>
                    <p>Start by sharing your original project request.</p>
                    <button
                      className="button button-primary"
                      onClick={() => setPage('Submit a Project')}
                    >
                      Submit your first project
                    </button>
                  </div>
                ) : (
                  <ProjectTable
                    projects={projects.slice(0, 5).map(p => ({
                      ...p,
                      client: p.client_name,
                      request: p.original_request,
                      requirements: p.requirements || [],
                      updatedAt: p.updated_at,
                      createdAt: p.created_at,
                    }))}
                    openProject={openProject}
                  />
                )}
              </section>
            </>
          )}

          {page === 'Submit a Project' && (
            <>
              <PageTitle
                eyebrow="MY WORKSPACE / NEW PROJECT"
                title="Submit your project"
                description="Tell us what you need. Please share your original requirements as clearly as possible."
              />

              <form className="form-panel" onSubmit={createClientProject}>
                <div className="form-section-title">
                  <span>01</span>
                  <div>
                    <h2>Project details</h2>
                    <p>Help us identify your project.</p>
                  </div>
                </div>

                <div className="form-grid">
                  <label>
                    Project name <em>Required</em>
                    <input
                      value={projectName}
                      onChange={e => setProjectName(e.target.value)}
                      placeholder="e.g. Business Website"
                      required
                    />
                  </label>

                  <label>
                    Your name or business name <em>Optional</em>
                    <input
                      value={clientName}
                      onChange={e => setClientName(e.target.value)}
                      placeholder="Enter your name"
                    />
                  </label>
                </div>

                <div className="form-section-title request-title">
                  <span>02</span>
                  <div>
                    <h2>Project requirements</h2>
                    <p>Describe what you want to build or achieve.</p>
                  </div>
                </div>

                <label className="full-label">
                  Your original project request <em>Required</em>
                  <textarea
                    className="request-textarea"
                    value={request}
                    onChange={e => setRequest(e.target.value)}
                    placeholder="Describe your project, features, expectations and any deadlines..."
                    required
                  />
                </label>

                <div className="textarea-footer">
                  <span>{request.length} characters</span>
                </div>

                <div className="form-footer">
                  <p>
                    <strong>Your words matter.</strong> Your original request
                    will be saved so the team can review it accurately.
                  </p>
                  <button
                    className="button button-primary"
                    type="submit"
                    disabled={saving}
                  >
                    {saving ? 'Submitting...' : 'Submit project →'}
                  </button>
                </div>
              </form>
            </>
          )}

          {page === 'My Projects' && (
            <>
              <PageTitle
                eyebrow="MY WORKSPACE / PROJECTS"
                title="My projects"
                description="View your submissions and check their progress."
              />

              {loading ? (
                <p>Loading your projects...</p>
              ) : projects.length === 0 ? (
                <div className="empty-state">
                  <h3>No projects found</h3>
                  <p>You haven't submitted a project yet.</p>
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>PROJECT</th>
                        <th>SUBMITTED</th>
                        <th>STATUS</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {projects.map(project => (
                        <tr key={project.id}>
                          <td>
                            <strong>{project.name}</strong>
                            <small>{project.client_name || userEmail}</small>
                          </td>
                          <td>{formatDate(project.created_at)}</td>
                          <td>
                            <span className="project-status">
                              {project.status}
                            </span>
                          </td>
                          <td>
                            <button
                              className="text-button"
                              onClick={() => openProject(project.id)}
                            >
                              Open →
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {page === 'Project Details' && activeProject && (
            <>
              <PageTitle
                eyebrow="MY WORKSPACE / PROJECT DETAILS"
                title={activeProject.name}
                description="Review your submitted request and respond to questions from the team."
                action={
                  <button
                    className="button button-secondary"
                    onClick={() => setPage('My Projects')}
                  >
                    ← My projects
                  </button>
                }
              />

              <div className="source-panel">
                <div className="source-heading">
                  <span className="eyebrow">YOUR ORIGINAL REQUEST</span>
                  <span className="source-lock">Preserved source</span>
                </div>
                <p>{activeProject.original_request}</p>
              </div>

              <div className="project-context">
                <div>
                  <span className="eyebrow">PROJECT STATUS</span>
                  <strong>{activeProject.status}</strong>
                </div>
                <span>Submitted {formatDate(activeProject.created_at)}</span>
              </div>

              <section className="section-block">
                <div className="section-heading">
                  <div>
                    <div className="eyebrow">CLARIFICATION</div>
                    <h2>Questions from the team</h2>
                  </div>
                </div>

                {questions.length === 0 ? (
                  <div className="empty-state">
                    <h3>No questions yet</h3>
                    <p>
                      The team has not added any clarification questions.
                      Check back later.
                    </p>
                  </div>
                ) : (
                  <div className="question-list">
                    {questions.map(question => {
                      const saved = responses.find(
                        r => r.question_id === question.id
                      )

                      return (
                        <div className="question-card" key={question.id}>
                          <div className="question-meta">
                            <span className="priority">
                              {question.priority || 'Clarification'}
                            </span>
                            <span>
                              {question.requirement || 'Project question'}
                            </span>
                          </div>

                          <p>{question.question}</p>

                          <label>
                            Your response
                            <textarea
                              value={responseDrafts[question.id] || ''}
                              onChange={e => setResponseDrafts(current => ({
                                ...current,
                                [question.id]: e.target.value,
                              }))}
                              placeholder="Write your answer here..."
                            />
                          </label>

                          <div className="question-footer">
                            <span className="response-hint">
                              {saved ? 'Previously saved response' : 'Not answered yet'}
                            </span>
                            <button
                              className="button button-primary"
                              disabled={saving}
                              onClick={() => saveResponse(question)}
                            >
                              Save response
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  )
}


function App() {
  const [session, setSession] = useState(null)
  const [userRole, setUserRole] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [mode, setMode] = useState('login')
  const [portal, setPortal] = useState(null)
  const [authChecking, setAuthChecking] = useState(false)
 
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  useEffect(() => {
    let mounted = true

    const loadSession = async () => {
      const { data, error } = await supabase.auth.getSession()

      if (error) {
        if (mounted) setError(error.message)
      } else if (mounted && data.session) {
        setSession(data.session)
      }

      if (mounted) setLoading(false)
    }

    loadSession()

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession)
        setUserRole(null)
      }
    )

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    let active = true

    const loadRole = async () => {
      if (!session?.user) {
        setUserRole(null)
        return
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', session.user.id)
        .single()

      if (!active) return

      if (error) {
        setError('Could not verify your account role. Please try again.')
        setUserRole(null)
      } else {
        setUserRole(data.role)
        setError('')
      }
    }

    loadRole()

    return () => {
      active = false
    }
  }, [session])

 
const handleAuth = async (event) => {
  event.preventDefault()
  setError('')
  setAuthChecking(true)

  try {
    if (mode === 'signup') {
      const { data, error } = await supabase.auth.signUp({
        email,
        password
      })

      if (error) {
        setError(error.message)
        return
      }

      setError(
        data.session
          ? 'Account created successfully. You can now sign in.'
          : 'Account created. Please confirm your email, then sign in.'
      )
      return
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    })

    if (error) {
      setError(error.message)
      return
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', data.user.id)
      .single()

    if (profileError || !profile) {
      await supabase.auth.signOut()
      setError('Could not verify your account role. Please try again.')
      return
    }

    const isAdminRole = profile.role === 'admin' || profile.role === 'demo_admin'
    const portalMatches = portal === 'admin' ? isAdminRole : profile.role === 'client'

    if (!portalMatches) {
      await supabase.auth.signOut()

      setError(
        isAdminRole
          ? 'This is an Admin account. Please choose Admin access.'
          : 'This is a Client account. Please choose Client access.'
      )
      return
    }

  } catch (err) {
    setError(err.message || 'Something went wrong. Please try again.')
  } finally {
    setAuthChecking(false)
  }
}


  const handleTryAdminView = async () => {
    setError('')
    setAuthChecking(true)

    try {
      const { error: anonError } = await supabase.auth.signInAnonymously()
      if (anonError) throw anonError

      const { error: rpcError } = await supabase.rpc('start_demo_admin_session')
      if (rpcError) throw rpcError

      // Reload the session so the new demo_admin role is picked up
      await supabase.auth.refreshSession()
      setError('')
    } catch (err) {
      await supabase.auth.signOut()
      setError(err.message || 'Could not start the admin view. Please try again.')
    } finally {
      setAuthChecking(false)
    }
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    setSession(null)
    setUserRole(null)
    setEmail('')
    setPassword('')
  }

  if (loading || authChecking) {
    return <div className="auth-loading">Loading BriefReady...</div>
  }

  if (session && !userRole && !error) {
    return <div className="auth-loading">Verifying account...</div>
  }

  if (session && (userRole === 'admin' || userRole === 'demo_admin')) {
    return (
      <WorkspaceApp
        onSignOut={handleSignOut}
        userEmail={session.user.email}
        isReadOnly={userRole === 'demo_admin'}
      />
    )
  }

if (session && userRole === 'client') {
  return (
    <ClientWorkspace
      onSignOut={handleSignOut}
      userEmail={session.user.email}
      userId={session.user.id}
    />
  )
}


  
  if (!portal) {
    return (
      <div className="auth-page">
        <aside className="auth-aside">
          <img className="auth-hero" src={landingPhoto} alt="BriefReady workspace" />
        </aside>

        <div className="auth-panel">
          <div className="auth-brand">
            <div className="brand-mark">B</div>
            <h1>BriefReady</h1>
          </div>

          <p>Clear requirements. Confident projects.</p>
          <h2>Choose your workspace</h2>

          <div className="portal-options">
            <button
              className="portal-card"
              onClick={() => {
                setPortal('admin')
                setMode('login')
                setError('')
              }}
            >
              <strong>Admin</strong>
              <small>Manage projects and workspace</small>
              <span className="portal-link">Admin sign in →</span>
            </button>

            <button
              className="portal-card"
              onClick={() => {
                setPortal('client')
                setMode('login')
                setError('')
              }}
            >
              <strong>Client</strong>
              <small>Submit and review project requirements</small>
              <span className="portal-link">Client access →</span>
            </button>
          </div>

          <button
            type="button"
            className="portal-link"
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '14px 0 0', textAlign: 'left' }}
            onClick={handleTryAdminView}
          >
            Try the read-only admin view (no sign-in needed)
          </button>
          {error && <p style={{ color: '#B3261E', fontSize: 14, marginTop: 10 }}>{error}</p>}
        </div>
      </div>
    )
  }

  return (
    <div className="auth-page">
      <aside className="auth-aside">
        <img className="auth-hero" src={landingPhoto} alt="BriefReady workspace" />
      </aside>

      <div className="auth-panel">
        <div className="auth-brand">
          <div className="brand-mark">B</div>
          <h1>BriefReady</h1>
        </div>

        <p>Clear requirements. Confident projects.</p>
        <h2>{portal === 'admin' ? 'Admin sign in' : 'Client access'}</h2>

        {portal === 'client' && (
          <div className="auth-tabs">
            <button
              className={mode === 'login' ? 'active' : ''}
              onClick={() => {
                setMode('login')
                setError('')
              }}
            >
              Sign in
            </button>
            <button
              className={mode === 'signup' ? 'active' : ''}
              onClick={() => {
                setMode('signup')
                setError('')
              }}
            >
              Create account
            </button>
          </div>
        )}

        <form onSubmit={handleAuth}>
          <label>
            Email address
            <input
              type="email"
              value={email}
              onChange={event => setEmail(event.target.value)}
              placeholder="Enter your email"
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={event => setPassword(event.target.value)}
              placeholder="Enter your password"
              minLength={6}
              required
            />
          </label>

          {error && <p className="auth-error">{error}</p>}

          <button className="button button-primary" type="submit">
            {portal === 'admin'
              ? 'Admin sign in'
              : mode === 'signup'
                ? 'Create account'
                : 'Client sign in'}
          </button>
        </form>

        <button
          className="text-button"
          type="button"
          onClick={() => {
            setPortal(null)
            setMode('login')
            setEmail('')
            setPassword('')
            setError('')
          }}
        >
          ← Back to workspace selection
        </button>
      </div>
    </div>
  )

}

export default App