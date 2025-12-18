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

// Types
interface User {
  id: string
  email: string
  name: string
  role: 'admin' | 'faculty' | 'student'
  department?: string
  semester?: number
}

interface TimetableParameters {
  classrooms: number
  batches: number
  subjects: string[]
  maxClassesPerDay: number
  classesPerWeek: { [subject: string]: number }
  faculties: { [subject: string]: string[] }
  avgLeavesPerMonth: number
  fixedSlots: any[]
}

interface LeaveRequest {
  id: string
  facultyId: string
  date: string
  reason: string
  status: 'pending' | 'approved' | 'rejected'
  replacementArranged: boolean
}

// Auth routes
app.post('/make-server-5fa0e413/signup', async (c) => {
  try {
    const { email, password, name, role, department, semester } = await c.req.json()
    
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      user_metadata: { name, role, department, semester },
      // Automatically confirm the user's email since an email server hasn't been configured.
      email_confirm: true
    })

    if (error) {
      console.log('Signup error:', error)
      return c.json({ error: error.message }, 400)
    }

    // Store additional user data
    await kv.set(`user:${data.user.id}`, {
      id: data.user.id,
      email,
      name,
      role,
      department,
      semester
    })

    return c.json({ 
      message: 'User created successfully',
      user: {
        id: data.user.id,
        email,
        name,
        role,
        department,
        semester
      }
    })
  } catch (error) {
    console.log('Signup error:', error)
    return c.json({ error: 'Internal server error during signup' }, 500)
  }
})

app.post('/make-server-5fa0e413/login', async (c) => {
  try {
    const { email, password } = await c.req.json()
    
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      console.log('Login error:', error)
      return c.json({ error: error.message }, 400)
    }

    // Get user data from kv store
    const userData = await kv.get(`user:${data.user.id}`)
    
    return c.json({ 
      message: 'Login successful',
      user: userData,
      session: data.session
    })
  } catch (error) {
    console.log('Login error:', error)
    return c.json({ error: 'Internal server error during login' }, 500)
  }
})

// Protected route helper
const requireAuth = async (c: any, next: any) => {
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

// Timetable parameters routes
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
    
    if (userData.role !== 'admin') {
      return c.json({ error: 'Admin access required' }, 403)
    }

    const parameters = await c.req.json()
    await kv.set('timetable:parameters', parameters)
    
    return c.json({ message: 'Parameters updated successfully' })
  } catch (error) {
    console.log('Error updating parameters:', error)
    return c.json({ error: 'Error updating parameters' }, 500)
  }
})

// Faculty parameters routes
app.get('/make-server-5fa0e413/faculty/:id/parameters', requireAuth, async (c) => {
  try {
    const facultyId = c.req.param('id')
    const parameters = await kv.get(`faculty:${facultyId}:parameters`) || {
      maxClassesPerDay: 4,
      preferredTimeSlots: ['9:00-10:00', '10:00-11:00', '11:00-12:00'],
      subjects: [],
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
    
    // Trigger timetable regeneration
    const timetable = await generateTimetable()
    
    return c.json({ 
      message: 'Faculty parameters updated successfully',
      timetableGenerated: !!timetable 
    })
  } catch (error) {
    console.log('Error updating faculty parameters:', error)
    return c.json({ error: 'Error updating faculty parameters' }, 500)
  }
})

// Leave management routes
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
    
    const leaveRequest: LeaveRequest = {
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
    
    // Auto-approve and arrange replacement (simplified for demo)
    setTimeout(async () => {
      const leaves = await kv.get(`leaves:${user.id}`) || []
      const updatedLeaves = leaves.map((leave: LeaveRequest) =>
        leave.id === leaveRequest.id 
          ? { ...leave, status: 'approved', replacementArranged: true }
          : leave
      )
      await kv.set(`leaves:${user.id}`, updatedLeaves)
      
      // Regenerate timetable with leave adjustments
      await generateTimetable()
    }, 2000)
    
    return c.json({ message: 'Leave request submitted successfully', leave: leaveRequest })
  } catch (error) {
    console.log('Error submitting leave request:', error)
    return c.json({ error: 'Error submitting leave request' }, 500)
  }
})

// Timetable generation

// New endpoint: personalized timetable generation for student/faculty selection
app.post('/make-server-5fa0e413/generate-timetable', requireAuth, async (c) => {
  try {
    const { studentId, facultySelections } = await c.req.json();
    if (!studentId || !facultySelections) {
      return c.json({ error: 'Missing studentId or facultySelections' }, 400);
    }

    // Get student and faculty info
    const student = await kv.get(`user:${studentId}`);
    if (!student) return c.json({ error: 'Student not found' }, 404);

    // Get timetable parameters
    const parameters = await kv.get('timetable:parameters');
    if (!parameters) return c.json({ error: 'Timetable parameters missing' }, 500);

    // Generate personalized timetable for this student
    // For demo: assign selected faculty to subjects for this student
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    const timeSlots = ['9:00-10:00', '10:00-11:00', '11:00-12:00', '12:00-1:00', '2:00-3:00', '3:00-4:00', '4:00-5:00'];
    const subjects = Object.keys(facultySelections);

    // Simple round-robin assignment for demo
    let subjectIdx = 0;
    const timetable = days.map(day => ({
      day,
      slots: timeSlots.map(time => {
        const subject = subjects[subjectIdx % subjects.length];
        const facultyId = facultySelections[subject];
        subjectIdx++;
        return {
          time,
          subject,
          faculty: facultyId,
          room: `Room ${Math.floor(Math.random() * (parameters.classrooms || 10)) + 1}`,
          batch: `Batch ${student.semester || 1}`
        };
      })
    }));

    // Store timetable for student
    await kv.set(`student:${studentId}:timetable`, timetable);

    // Store timetable for each selected faculty (append to their timetable list)
    for (const subject in facultySelections) {
      const facultyId = facultySelections[subject];
      const facultyTimetables = await kv.get(`faculty:${facultyId}:timetables`) || [];
      facultyTimetables.push({ studentId, subject, timetable });
      await kv.set(`faculty:${facultyId}:timetables`, facultyTimetables);
    }

    return c.json({ message: 'Personalized timetable generated', timetable });
  } catch (error) {
    console.log('Error generating personalized timetable:', error);
    return c.json({ error: 'Error generating personalized timetable' }, 500);
  }
});

app.get('/make-server-5fa0e413/timetable', requireAuth, async (c) => {
  try {
    const timetable = await kv.get('current:timetable')
    return c.json(timetable || [])
  } catch (error) {
    console.log('Error fetching timetable:', error)
    return c.json({ error: 'Error fetching timetable' }, 500)
  }
})

// Student faculty selection
app.get('/make-server-5fa0e413/student/:id/faculty-selection', requireAuth, async (c) => {
  try {
    const studentId = c.req.param('id')
    const selections = await kv.get(`student:${studentId}:faculty-selection`) || {}
    
    return c.json(selections)
  } catch (error) {
    console.log('Error fetching faculty selections:', error)
    return c.json({ error: 'Error fetching faculty selections' }, 500)
  }
})

// Return list of all faculties with their parameters so students can see updates
app.get('/make-server-5fa0e413/faculties', requireAuth, async (c) => {
  try {
    // Get all users, filter faculty
    const allUsers = await kv.getByPrefix('user:') || []
    const facultyUsers = allUsers.filter((u: any) => u.role === 'faculty')

    const result = [] as any[]
    for (const f of facultyUsers) {
      const params = await kv.get(`faculty:${f.id}:parameters`) || { subjects: [], preferredTimeSlots: [] }

      result.push({
        id: f.id,
        name: f.name,
        department: f.department || 'N/A',
        subjects: params.subjects || [],
        preferredTimeSlots: params.preferredTimeSlots || [],
        // Provide some optional UI-friendly defaults
        rating: f.rating || 4.5,
        experience: f.experience || 'N/A',
        specialization: f.specialization || '',
        image: f.image || ''
      })
    }

    return c.json(result)
  } catch (error) {
    console.log('Error fetching faculties:', error)
    return c.json({ error: 'Error fetching faculties' }, 500)
  }
})

app.post('/make-server-5fa0e413/student/:id/faculty-selection', requireAuth, async (c) => {
  try {
    const studentId = c.req.param('id')
    const selections = await c.req.json()
    
    await kv.set(`student:${studentId}:faculty-selection`, selections)
    
    return c.json({ message: 'Faculty selections updated successfully' })
  } catch (error) {
    console.log('Error updating faculty selections:', error)
    return c.json({ error: 'Error updating faculty selections' }, 500)
  }
})

// Timetable generation algorithm
async function generateTimetable() {
  try {
    const parameters = await kv.get('timetable:parameters')
    if (!parameters) return null

    // Get all registered faculty users
    const allFacultyUsers = await kv.getByPrefix('user:') || []
    const facultyUsers = allFacultyUsers
      .filter((userData: any) => userData.role === 'faculty')
      .map((userData: any) => userData.name)

    console.log('Registered faculty users:', facultyUsers)

    // Get all faculty leaves by user ID
    const allLeaves: { [facultyName: string]: LeaveRequest[] } = {}
    for (const facultyUser of allFacultyUsers.filter((u: any) => u.role === 'faculty')) {
      const facultyLeaves = await kv.get(`leaves:${facultyUser.id}`) || []
      allLeaves[facultyUser.name] = facultyLeaves.filter((leave: LeaveRequest) => leave.status === 'approved')
    }

    // Generate optimized timetable
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
    const timeSlots = ['9:00-10:00', '10:00-11:00', '11:00-12:00', '12:00-1:00', '2:00-3:00', '3:00-4:00', '4:00-5:00']
    
    const timetable = days.map(day => ({
      day,
      slots: timeSlots.map(time => {
        const subject = parameters.subjects[Math.floor(Math.random() * parameters.subjects.length)]
        
        // Try to use registered faculty users first, then fallback to parameters
        let availableFaculty = facultyUsers.filter((facultyName: string) => {
          // Check if faculty is on leave for this day
          const facultyLeaves = allLeaves[facultyName] || []
          const today = new Date().toISOString().split('T')[0]
          return !facultyLeaves.some(leave => leave.date === today)
        })

        // If no registered faculty available, use from parameters
        if (availableFaculty.length === 0) {
          availableFaculty = parameters.faculties[subject]?.filter((faculty: string) => {
            const facultyLeaves = allLeaves[faculty] || []
            const today = new Date().toISOString().split('T')[0]
            return !facultyLeaves.some(leave => leave.date === today)
          }) || []
        }
        
        const faculty = availableFaculty.length > 0 
          ? availableFaculty[Math.floor(Math.random() * availableFaculty.length)]
          : 'TBA (No Faculty Available)'

        return {
          time,
          subject,
          faculty,
          room: `Room ${Math.floor(Math.random() * parameters.classrooms) + 1}`,
          batch: `Batch ${Math.floor(Math.random() * parameters.batches) + 1}`
        }
      })
    }))

    console.log('Generated timetable with faculty assignments')
    
    // Save generated timetable
    await kv.set('current:timetable', timetable)
    
    return timetable
  } catch (error) {
    console.log('Error in timetable generation:', error)
    throw error
  }
}

// Health check
app.get('/make-server-5fa0e413/health', (c) => {
  return c.json({ status: 'OK', message: 'Smart Timetable Server is running' })
})

console.log('Smart Timetable Server starting...')
Deno.serve(app.fetch)