// @ts-nocheck
import { Hono } from 'npm:hono'
import { cors } from 'npm:hono/cors'
import { logger } from 'npm:hono/logger'
import { createClient } from 'npm:@supabase/supabase-js'
import * as kv from './kv_store.tsx'

const app = new Hono()

// Middleware
app.use('*', cors({
  origin: '*',
  allowHeaders: ['*'],
  allowMethods: ['POST', 'GET', 'OPTIONS', 'PUT', 'DELETE'],
}))
app.use('*', logger(console.log))

// Initialize Supabase client
const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
)

// Auth middleware
const requireAuth = async (c: any, next: () => Promise<void>) => {
  const accessToken = c.req.header('Authorization')?.split(' ')[1]
  if (!accessToken) {
    return c.json({ error: 'Unauthorized' }, 401)
  }
  const { data: { user }, error } = await supabase.auth.getUser(accessToken)
  if (!user || error) {
    return c.json({ error: 'Unauthorized' }, 401)
  }
  c.set('user', user)
  await next()
}

// Student enrolled subjects
app.get('/make-server-5fa0e413/student/:id/enrolled-subjects', requireAuth, async (c) => {
  try {
    const studentId = c.req.param('id')
    const enrolledSubjects = await kv.get(`student:${studentId}:enrolled-subjects`)
    if (!enrolledSubjects) {
      return c.json([])
    }
    return c.json(enrolledSubjects)
  } catch (error) {
    console.log('Error fetching enrolled subjects:', error)
    return c.json({ error: 'Error fetching enrolled subjects' }, 500)
  }
})

// Timetable parameters
app.get('/make-server-5fa0e413/parameters', requireAuth, async (c) => {
  try {
    const parameters = await kv.get('timetable:parameters') || {
      classrooms: 10,
      batches: 8,
      subjects: ['Mathematics', 'Physics', 'Chemistry', 'Computer Science', 'English'],
      maxClassesPerDay: 8,
      classesPerWeek: {
        'Mathematics': 6,
        'Physics': 5,
        'Chemistry': 5,
        'Computer Science': 6,
        'English': 4
      },
      faculties: {
        'Mathematics': ['Dr. Smith', 'Prof. Johnson'],
        'Physics': ['Dr. Wilson', 'Prof. Brown'],
        'Chemistry': ['Dr. Davis', 'Prof. Miller'],
        'Computer Science': ['Prof. Garcia', 'Dr. Taylor'],
        'English': ['Dr. Anderson', 'Prof. Thomas']
      },
      avgLeavesPerMonth: 2,
      fixedSlots: []
    }
    return c.json(parameters)
  } catch (error) {
    console.log('Error fetching parameters:', error)
    return c.json({ error: 'Error fetching parameters' }, 500)
  }
})

app.post('/make-server-5fa0e413/parameters', requireAuth, async (c) => {
  try {
    const user = c.get('user')
    const userData = await kv.get(`user:${user.id}`)
    if (!userData || userData.role !== 'admin') {
      return c.json({ error: 'Admin access required' }, 403)
    }
    const parameters = await c.req.json()
    await kv.set('timetable:parameters', parameters)
    return c.json({ message: 'Parameters updated successfully', parameters })
  } catch (error) {
    console.log('Error updating parameters:', error)
    return c.json({ error: 'Error updating parameters' }, 500)
  }
})

// Faculty parameters
app.get('/make-server-5fa0e413/faculty/:id/parameters', requireAuth, async (c) => {
  try {
    const facultyId = c.req.param('id')
    const parameters = await kv.get(`faculty:${facultyId}:parameters`) || {
      maxClassesPerDay: 4,
      preferredTimeSlots: ['9:00-10:00', '10:00-11:00', '11:00-12:00'],
      unavailableDays: []
    }
    return c.json(parameters)
  } catch (error) {
    console.log('Error fetching faculty parameters:', error)
    return c.json({ error: 'Error fetching faculty parameters' }, 500)
  }
})

app.post('/make-server-5fa0e413/faculty/:id/parameters', requireAuth, async (c) => {
  try {
    const facultyId = c.req.param('id')
    const parameters = await c.req.json()
    await kv.set(`faculty:${facultyId}:parameters`, parameters)
    return c.json({ message: 'Faculty parameters updated successfully' })
  } catch (error) {
    console.log('Error updating faculty parameters:', error)
    return c.json({ error: 'Error updating faculty parameters' }, 500)
  }
})

// Leave management
app.get('/make-server-5fa0e413/leaves/:facultyId', requireAuth, async (c) => {
  try {
    const facultyId = c.req.param('facultyId')
    const leaves = await kv.get(`leaves:${facultyId}`) || []
    return c.json(leaves)
  } catch (error) {
    console.log('Error fetching leaves:', error)
    return c.json({ error: 'Error fetching leaves' }, 500)
  }
})

app.post('/make-server-5fa0e413/leaves', requireAuth, async (c) => {
  try {
    const user = c.get('user')
    const { date, reason } = await c.req.json()
    const leaveRequest = {
      id: Date.now().toString(),
      facultyId: user.id,
      date,
      reason,
      status: 'pending',
      replacementArranged: false
    }
    const existingLeaves = await kv.get(`leaves:${user.id}`) || []
    const updatedLeaves = [...existingLeaves, leaveRequest]
    await kv.set(`leaves:${user.id}`, updatedLeaves)

    // Simulate approval and replacement
    setTimeout(async () => {
      const leaves = await kv.get(`leaves:${user.id}`) || []
      const updatedLeaves = leaves.map(leave =>
        leave.id === leaveRequest.id
          ? { ...leave, status: 'approved', replacementArranged: true }
          : leave
      )
      await kv.set(`leaves:${user.id}`, updatedLeaves)
    }, 2000)

    return c.json({ message: 'Leave request submitted successfully', leave: leaveRequest })
  } catch (error) {
    console.log('Error submitting leave request:', error)
    return c.json({ error: 'Error submitting leave request' }, 500)
  }
})

// Faculties list
app.get('/make-server-5fa0e413/faculties', requireAuth, async (c) => {
  try {
    const allUsers = await kv.getByPrefix('user:') || []
    const facultyUsers = allUsers.filter((u) => u.role === 'faculty')
    const result = []
    for (const f of facultyUsers) {
      const params = await kv.get(`faculty:${f.id}:parameters`) || { subjects: [], preferredTimeSlots: [] }
      result.push({
        id: f.id,
        name: f.name,
        subjects: params.subjects || [],
        preferredTimeSlots: params.preferredTimeSlots || [],
        rating: f.rating || 4.5,
        experience: f.experience || 'N/A',
        specialization: f.specialization || '',
        image: f.image || ''
      })
    }
    return c.json(result)
  } catch (error) {
    return c.json({ error: 'Error fetching faculties' }, 500)
  }
})

console.log('Smart Timetable Server starting...')
Deno.serve(app.fetch)

// Add POST endpoint for student enrolled subjects
app.post('/make-server-5fa0e413/student/:id/enrolled-subjects', requireAuth, async (c) => {
  try {
    const studentId = c.req.param('id')
    const subjects = await c.req.json()
    await kv.set(`student:${studentId}:enrolled-subjects`, subjects)
    return c.json({ message: 'Enrolled subjects updated successfully', subjects })
  } catch (error) {
    console.log('Error updating enrolled subjects:', error)
    return c.json({ error: 'Error updating enrolled subjects' }, 500)
  }
})

// Add POST endpoint for timetable generation
app.post('/make-server-5fa0e413/generate-timetable', requireAuth, async (c) => {
  try {
    // Dummy timetable generation logic
    const { studentId, preferences } = await c.req.json()
    // You can replace this with your actual logic
    const timetable = {
      studentId,
      slots: [
        { day: 'Monday', subject: 'Mathematics', time: '9:00-10:00' },
        { day: 'Tuesday', subject: 'Physics', time: '10:00-11:00' },
      ]
    }
    return c.json(timetable)
  } catch (error) {
    console.log('Error generating timetable:', error)
    return c.json({ error: 'Error generating personalized timetable' }, 500)
  }
})

export default app
