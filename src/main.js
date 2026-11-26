import './style.css'
import { supabase } from './supabaseClient.js'

const app = document.querySelector('#app')

let currentUser = null
let students = []
let courses = []
let departments = []
let editingStudentId = null
let searchText = ''

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char])
}

function showMessage(message, isError = false) {
  const element = document.querySelector('#message')

  if (element) {
    element.textContent = message
    element.className = isError ? 'message error' : 'message'
  }
}

function renderLogin() {
  app.innerHTML = `
    <div class="container">
      <h1>Student Records System</h1>

      <div id="message" class="message"></div>

      <h2>Login</h2>

      <form id="loginForm">
        <input
          type="email"
          id="loginEmail"
          placeholder="Email"
          required
        >

        <input
          type="password"
          id="loginPassword"
          placeholder="Password"
          required
        >

        <button type="submit">Login</button>
      </form>

      <div class="section">
        <h2>Register Operator</h2>

        <form id="registerForm">
          <input
            type="email"
            id="registerEmail"
            placeholder="Email"
            required
          >

          <input
            type="password"
            id="registerPassword"
            placeholder="Password (minimum 6 characters)"
            minlength="6"
            required
          >

          <button type="submit">Register</button>
        </form>
      </div>
    </div>
  `
}

async function loadData() {
  const [
    studentsResult,
    coursesResult,
    departmentsResult
  ] = await Promise.all([
    supabase
      .from('students')
      .select('*')
      .order('student_id', { ascending: true }),

    supabase
      .from('courses')
      .select('*')
      .order('course_id', { ascending: true }),

    supabase
      .from('departments')
      .select('*')
      .order('department_id', { ascending: true })
  ])

  if (studentsResult.error) throw studentsResult.error
  if (coursesResult.error) throw coursesResult.error
  if (departmentsResult.error) throw departmentsResult.error

  students = studentsResult.data || []
  courses = coursesResult.data || []
  departments = departmentsResult.data || []
}

function getCourseName(courseId) {
  const course = courses.find(
    item => String(item.course_id) === String(courseId)
  )

  if (!course) return 'No course assigned'

  return `${course.course_code || ''} ${course.course_name || ''}`.trim()
}

function getDepartmentName(departmentId, fallback = '') {
  const department = departments.find(
    item => String(item.department_id) === String(departmentId)
  )

  return department?.department_name || fallback || 'No department assigned'
}

function renderDashboard() {
  const filteredStudents = students.filter(student => {
    const fullName =
      `${student.first_name || ''} ${student.last_name || ''}`.toLowerCase()

    const search = searchText.toLowerCase()

    return (
      fullName.includes(search) ||
      String(student.student_no || '').toLowerCase().includes(search) ||
      String(student.email || '').toLowerCase().includes(search) ||
      getCourseName(student.course_id).toLowerCase().includes(search)
    )
  })

  const courseOptions = courses.map(course => `
    <option value="${course.course_id}">
      ${escapeHTML(course.course_code)}
      ${escapeHTML(course.course_name)}
      - ${escapeHTML(
        getDepartmentName(course.department_id, course.department)
      )}
    </option>
  `).join('')

  const studentRecords = filteredStudents.map(student => `
    <div class="record">
      <p><strong>Student No:</strong>
        ${escapeHTML(student.student_no)}
      </p>

      <p><strong>Name:</strong>
        ${escapeHTML(student.first_name)}
        ${escapeHTML(student.last_name)}
      </p>

      <p><strong>Email:</strong>
        ${escapeHTML(student.email)}
      </p>

      <p><strong>Course:</strong>
        ${escapeHTML(getCourseName(student.course_id))}
      </p>

      <p><strong>Year Level:</strong>
        ${escapeHTML(student.year_level)}
      </p>

      <div class="actions">
        <button
          class="small edit-button"
          data-id="${student.student_id}"
        >Edit</button>

        <button
          class="small danger delete-button"
          data-id="${student.student_id}"
        >Delete</button>
      </div>
    </div>
  `).join('')

  const courseReports = courses.map(course => {
    const count = students.filter(
      student =>
        String(student.course_id) === String(course.course_id)
    ).length

    return `
      <div class="record">
        <p><strong>${escapeHTML(course.course_code)}</strong></p>
        <p>${escapeHTML(course.course_name)}</p>
        <p>
          Department:
          ${escapeHTML(
            getDepartmentName(course.department_id, course.department)
          )}
        </p>
        <p>Number of Students: ${count}</p>
      </div>
    `
  }).join('')

  app.innerHTML = `
    <div class="container">
      <h1>Student Records System</h1>

      <p>
        Logged in as:
        <strong>${escapeHTML(currentUser?.email)}</strong>
      </p>

      <button id="logoutButton" class="secondary">Sign Out</button>

      <div id="message" class="message"></div>

      <div class="section">
        <h2>${editingStudentId ? 'Edit Student' : 'Add Student'}</h2>

        <form id="studentForm">
          <div class="form-grid">
            <input
              type="text"
              id="studentNo"
              placeholder="Student Number"
            >

            <input
              type="text"
              id="firstName"
              placeholder="First Name"
            >

            <input
              type="text"
              id="lastName"
              placeholder="Last Name"
            >

            <input
              type="email"
              id="studentEmail"
              placeholder="Email"
            >

            <input
              type="number"
              id="yearLevel"
              placeholder="Year Level"
              min="1"
              max="32767"
            >

            <select id="courseId">
              <option value="">Select Course</option>
              ${courseOptions}
            </select>
          </div>

          <button type="submit">
            ${editingStudentId ? 'Update Student' : 'Add Student'}
          </button>

          ${
            editingStudentId
              ? '<button type="button" id="cancelEdit" class="secondary">Cancel Edit</button>'
              : ''
          }
        </form>
      </div>

      <div class="section">
        <h2>Student Records (${students.length})</h2>

        <input
          type="text"
          id="searchInput"
          placeholder="Search by student number, name, email, or course"
          value="${escapeHTML(searchText)}"
        >

        <div id="studentList">
          ${studentRecords || '<p>No student records found.</p>'}
        </div>
      </div>

      <div class="section">
        <h2>Course Report</h2>

        <p>Total Students: ${students.length}</p>
        <p>Total Courses: ${courses.length}</p>
        <p>Total Departments: ${departments.length}</p>

        ${courseReports || '<p>No courses found.</p>'}
      </div>
    </div>
  `

  if (editingStudentId) {
    const student = students.find(
      item => String(item.student_id) === String(editingStudentId)
    )

    if (student) {
      document.querySelector('#studentNo').value =
        student.student_no || ''

      document.querySelector('#firstName').value =
        student.first_name || ''

      document.querySelector('#lastName').value =
        student.last_name || ''

      document.querySelector('#studentEmail').value =
        student.email || ''

      document.querySelector('#yearLevel').value =
        student.year_level ?? ''

      document.querySelector('#courseId').value =
        student.course_id ?? ''
    }
  }
}

async function refreshDashboard() {
  try {
    await loadData()
    renderDashboard()
  } catch (error) {
    console.error(error)

    app.innerHTML = `
      <div class="container">
        <h2>Unable to Load Records</h2>
        <p>${escapeHTML(error.message)}</p>
        <button id="retryButton">Try Again</button>
        <button id="logoutButton" class="secondary">Sign Out</button>
      </div>
    `
  }
}

app.addEventListener('submit', async event => {
  event.preventDefault()

  if (event.target.id === 'loginForm') {
    const email = document.querySelector('#loginEmail').value.trim()
    const password = document.querySelector('#loginPassword').value

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    })

    if (error) showMessage(error.message, true)
  }

  if (event.target.id === 'registerForm') {
    const email = document.querySelector('#registerEmail').value.trim()
    const password = document.querySelector('#registerPassword').value

    const { error } = await supabase.auth.signUp({
      email,
      password
    })

    if (error) {
      showMessage(error.message, true)
    } else {
      showMessage(
        'Registration submitted. Check your email if confirmation is required.'
      )
    }
  }

  if (event.target.id === 'studentForm') {
    const studentNo =
      document.querySelector('#studentNo').value.trim()

    const firstName =
      document.querySelector('#firstName').value.trim()

    const lastName =
      document.querySelector('#lastName').value.trim()

    const email =
      document.querySelector('#studentEmail').value.trim()

    const yearValue =
      document.querySelector('#yearLevel').value

    const courseValue =
      document.querySelector('#courseId').value

    const selectedCourse = courses.find(
      course => String(course.course_id) === String(courseValue)
    )

    const studentData = {
      student_no: studentNo || null,
      first_name: firstName || null,
      last_name: lastName || null,
      email: email || null,
      year_level: yearValue ? Number(yearValue) : null,
      course_id: courseValue ? Number(courseValue) : null,
      course: selectedCourse?.course_name || null
    }

    let result

    if (editingStudentId) {
      result = await supabase
        .from('students')
        .update(studentData)
        .eq('student_id', editingStudentId)
    } else {
      result = await supabase
        .from('students')
        .insert([studentData])
    }

    if (result.error) {
      showMessage(result.error.message, true)
      return
    }

    editingStudentId = null
    searchText = ''

    await refreshDashboard()
  }
})

app.addEventListener('click', async event => {
  if (event.target.id === 'logoutButton') {
    const { error } = await supabase.auth.signOut()

    if (error) showMessage(error.message, true)
  }

  if (event.target.id === 'cancelEdit') {
    editingStudentId = null
    renderDashboard()
  }

  if (event.target.id === 'retryButton') {
    await refreshDashboard()
  }

  if (event.target.classList.contains('edit-button')) {
    editingStudentId = event.target.dataset.id
    renderDashboard()
  }

  if (event.target.classList.contains('delete-button')) {
    const id = event.target.dataset.id

    if (confirm('Are you sure you want to delete this student?')) {
      const { error } = await supabase
        .from('students')
        .delete()
        .eq('student_id', id)

      if (error) {
        alert(error.message)
      } else {
        await refreshDashboard()
      }
    }
  }
})

app.addEventListener('input', event => {
  if (event.target.id === 'searchInput') {
    searchText = event.target.value

    const position = event.target.selectionStart

    renderDashboard()

    const searchInput = document.querySelector('#searchInput')

    searchInput.focus()
    searchInput.setSelectionRange(position, position)
  }
})

supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_OUT') {
    currentUser = null
    students = []
    courses = []
    departments = []
    editingStudentId = null
    searchText = ''

    renderLogin()
    return
  }

  if (session?.user) {
    currentUser = session.user
    void refreshDashboard()
  }
})

async function initializeApp() {
  renderLogin()

  const { data, error } = await supabase.auth.getSession()

  if (error) {
    showMessage(error.message, true)
    return
  }

  if (data.session?.user) {
    currentUser = data.session.user
    await refreshDashboard()
  }
}

initializeApp()