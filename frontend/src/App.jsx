
import React, { useEffect, useState } from 'react'
import './App.css'
import { supabase } from './supabase'
import AdminLogin from './AdminLogin'
import AddHospital from './AddHospital'
import PatientAuth from './PatientAuth'

const API_URL = import.meta.env.VITE_API_URL || 'https://healthconnect-ai-4qgk.onrender.com'


const normalizeSearch = (value) => {
  let text = String(value || '').toLowerCase().trim()

  const replacements = [
    // Emergency symptoms - keep these before general symptoms
    [/తీవ్రమైన ఛాతి నొప్పి|తీవ్ర గుండె నొప్పి/g, 'severe chest pain'],
    [/శ్వాస తీసుకోవడం కష్టం|ఊపిరి ఆడటం లేదు|శ్వాస ఆడటం లేదు/g, 'difficulty breathing'],
    [/స్పృహ తప్పడం|అపస్మారక స్థితి/g, 'unconscious'],
    [/తీవ్ర రక్తస్రావం|ఎక్కువ రక్తం పోవడం/g, 'severe bleeding'],

    // Location and hospital words
    [/కాకినాడలో|కాకినాడకి|కాకినాడ/g, 'kakinada'],
    [/హాస్పిటల్స్|హాస్పిటల్|ఆసుపత్రులు|ఆసుపత్రి|వైద్యశాల/g, 'hospital'],

    // Cardiology
    [/నాకు గుండె నొప్పి|గుండె నొప్పి|ఛాతి నొప్పి|హార్ట్ పెయిన్/g, 'chest pain'],
    [/గుండె సమస్య|హృదయ సమస్య|గుండె దడ/g, 'heart problem palpitations'],

    // Neurology
    [/తలనొప్పి|తల నొప్పి/g, 'headache'],
    [/మైగ్రేన్/g, 'migraine'],
    [/మూర్ఛ|ఫిట్స్/g, 'seizure'],

    // Orthopedics
    [/కీళ్ల నొప్పి|కీళ్ళ నొప్పి/g, 'joint pain'],
    [/వెన్ను నొప్పి|నడుము నొప్పి/g, 'back pain'],
    [/మోకాలి నొప్పి/g, 'knee pain'],
    [/కాలు నొప్పి/g, 'leg pain'],
    [/ఎముక విరగడం|ఎముకల సమస్య/g, 'fracture bone pain'],

    // Nephrology
    [/కిడ్నీ నొప్పి|మూత్రపిండాల నొప్పి/g, 'kidney pain'],
    [/మూత్ర సమస్య|మూత్ర విసర్జన సమస్య/g, 'urine problem'],

    // General Medicine
    [/జ్వరం|జ్వరము/g, 'fever'],
    [/దగ్గు/g, 'cough'],
    [/జలుబు/g, 'cold'],
    [/వాంతులు|వాంతి/g, 'vomiting'],
    [/కడుపు నొప్పి|పొట్ట నొప్పి/g, 'stomach pain'],
    [/బలహీనత|నీరసం/g, 'weakness'],
    [/ఒళ్ళు నొప్పులు|శరీర నొప్పులు/g, 'body pains'],

    // Specialty names
    [/కార్డియాలజీ|గుండె వైద్యం/g, 'cardiology'],
    [/న్యూరాలజీ|నరాల వైద్యం/g, 'neurology'],
    [/ఆర్థోపెడిక్స్|ఎముకల వైద్యం/g, 'orthopedics'],
    [/నెఫ్రాలజీ|కిడ్నీ వైద్యం/g, 'nephrology'],
    [/జనరల్ మెడిసిన్|సాధారణ వైద్యం/g, 'general medicine']
  ]

  return replacements.reduce(
    (result, [pattern, replacement]) =>
      result.replace(pattern, replacement),
    text
  )
}


function App() {
  const [page, setPage] = useState('home')
  const [hospitals, setHospitals] = useState([])
  const [adminHospitals, setAdminHospitals] = useState([])
  const [search, setSearch] = useState('')
  const [recommendations, setRecommendations] = useState([])
  const [recommendationLoading, setRecommendationLoading] = useState(false)
  const [recommendationError, setRecommendationError] = useState('')
  const [recommendationMessage, setRecommendationMessage] = useState('')
  const [voiceError, setVoiceError] = useState('')
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [language, setLanguage] = useState('en-IN')
  const [adminUser, setAdminUser] = useState(null)
  const [patientUser, setPatientUser] = useState(null)
  const [editingHospital, setEditingHospital] = useState(null)
  const [editLoading, setEditLoading] = useState(false)
  const [editError, setEditError] = useState('')
  const [editForm, setEditForm] = useState({
    name: '',
    city: '',
    address: '',
    phone: '',
    specialties: ''
  })

  useEffect(() => {
    fetchHospitals()
    checkSession()
  }, [])

  const fetchHospitals = async () => {
    try {
      const response = await fetch(`${API_URL}/hospitals`)
      if (!response.ok) throw new Error('Unable to load hospitals')

      const data = await response.json()
      setHospitals(Array.isArray(data) ? data : data.hospitals || [])
    } catch (err) {
      console.error('Hospital loading error:', err)
    }
  }

  const fetchAdminHospitals = async () => {
    try {
      const {
        data: { session }
      } = await supabase.auth.getSession()

      if (!session?.access_token) return

      const response = await fetch(`${API_URL}/admin/hospitals`, {
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      })

      if (!response.ok) {
        throw new Error('Unable to load admin hospitals')
      }

      const data = await response.json()
      setAdminHospitals(Array.isArray(data) ? data : data.hospitals || [])
    } catch (err) {
      console.error('Admin hospital loading error:', err)
    }
  }

  const checkSession = async () => {
    try {
      const {
        data: { session }
      } = await supabase.auth.getSession()

      if (!session?.user) return

      const user = session.user

      const { data: adminData, error: adminError } = await supabase
        .from('admin_users')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle()

      if (!adminError && adminData) {
        setAdminUser(user)
        setPage('admin')
        await fetchAdminHospitals()
        return
      }

      const { data: patientData, error: patientError } = await supabase
        .from('patient_profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle()

      if (!patientError && patientData) {
        setPatientUser(user)
        setPage('patient-dashboard')
      }
    } catch (err) {
      console.error('Session check error:', err)
    }
  }

  const handleAdminLogin = async (user) => {
    setAdminUser(user)
    setPatientUser(null)
    setPage('admin')
    await fetchAdminHospitals()
  }

  const handlePatientLogin = async (user) => {
    setPatientUser(user)
    setAdminUser(null)
    setPage('patient-dashboard')
  }

  const handleAdminLogout = async () => {
    const { error } = await supabase.auth.signOut()

    if (error) {
      alert(error.message)
      return
    }

    setAdminUser(null)
    setPatientUser(null)
    setPage('home')
  }

  const handlePatientLogout = async () => {
    const { error } = await supabase.auth.signOut()

    if (error) {
      alert(error.message)
      return
    }

    setPatientUser(null)
    setAdminUser(null)
    setPage('home')
  }





  const stopSpeech = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    setIsSpeaking(false)
  }

  const speakText = (message) => {
    if (!('speechSynthesis' in window)) {
      setVoiceError('Voice output is not supported in this browser.')
      return
    }

    const synth = window.speechSynthesis
    synth.cancel()
    setIsSpeaking(false)
    setVoiceError('')

    const findAndSpeak = () => {
      const voices = synth.getVoices()

      if (!voices.length) {
        setVoiceError('Voice list is not available. Please try again.')
        return
      }

      const femaleHints = [
        'female', 'woman', 'zira', 'samantha',
        'heera', 'kalpana', 'swara', 'neerja',
        'priya', 'vani', 'manjula', 'lekha', 'siri'
      ]

      const isFemaleVoice = (voice) =>
        femaleHints.some((hint) =>
          voice.name.toLowerCase().includes(hint)
        )

      const requestedLanguage = language.toLowerCase()

      let selectedVoice = voices.find((voice) =>
        voice.lang.toLowerCase() === requestedLanguage &&
        isFemaleVoice(voice)
      )

      if (!selectedVoice) {
        selectedVoice = voices.find((voice) =>
          voice.lang.toLowerCase().startsWith(
            requestedLanguage.split('-')[0]
          )
        )
      }

      if (!selectedVoice) {
        selectedVoice = voices.find((voice) =>
          voice.lang.toLowerCase().startsWith('en') &&
          isFemaleVoice(voice)
        )
      }

      if (!selectedVoice) {
        setVoiceError('No suitable voice is available.')
        return
      }

      const utterance = new SpeechSynthesisUtterance(message)

      utterance.voice = selectedVoice
      utterance.lang = selectedVoice.lang
      utterance.rate = 0.9
      utterance.pitch = 1.05

      utterance.onstart = () => {
        setIsSpeaking(true)
      }

      utterance.onend = () => {
        setIsSpeaking(false)
      }


      utterance.onerror = (event) => {
        setIsSpeaking(false)

        console.log('Speech playback error:', event.error)

        if (event.error === 'interrupted' || event.error === 'canceled') {
          setVoiceError('')
          return
       }

       setVoiceError('Voice playback issue: ' + event.error)
    }


      synth.speak(utterance)
    }

    if (synth.getVoices().length) {
      findAndSpeak()
    } else {
      synth.addEventListener('voiceschanged', findAndSpeak, {
        once: true
      })

      window.setTimeout(() => {
        if (!synth.speaking && !synth.pending) {
          findAndSpeak()
        }
      }, 1000)
    }
  }



  const getRecommendations = async (symptoms, options = {}) => {
    const { speak = false } = options
    const cleanSymptoms = String(symptoms || '').trim()

    const messages = {
      'en-IN': {
        describe: 'Please describe your symptoms.',
        emergency: 'Emergency symptoms detected. Please seek immediate medical attention. In India, call 112 for emergency assistance.',
        noMatch: 'No verified hospital matched these symptoms. Please consult a qualified doctor.',
        found: 'matching verified hospitals found.',
        specialties: 'Suggested specialties:',
        error: 'Unable to get hospital recommendations. Please try again.'
      },
      'te-IN': {
        describe: 'దయచేసి మీ ఆరోగ్య సమస్యలను వివరించండి.',
        emergency: 'అత్యవసర లక్షణాలు గుర్తించబడ్డాయి. వెంటనే వైద్య సహాయం పొందండి. భారతదేశంలో అత్యవసర సహాయం కోసం 112 కి కాల్ చేయండి.',
        noMatch: 'మీ లక్షణాలకు సరిపోయే ధృవీకరించిన ఆసుపత్రి కనుగొనబడలేదు. దయచేసి అర్హత కలిగిన వైద్యుడిని సంప్రదించండి.',
        found: 'ధృవీకరించిన ఆసుపత్రులు కనుగొనబడ్డాయి.',
        specialties: 'సూచించిన వైద్య విభాగాలు:',
        error: 'ఆసుపత్రుల వివరాలు పొందడంలో సమస్య వచ్చింది. దయచేసి మళ్లీ ప్రయత్నించండి.'
      },
      'hi-IN': {
        describe: 'कृपया अपनी स्वास्थ्य समस्याओं के बारे में बताएं।',
        emergency: 'आपातकालीन लक्षण पाए गए हैं। तुरंत चिकित्सा सहायता लें। भारत में आपातकालीन सहायता के लिए 112 पर कॉल करें।',
        noMatch: 'आपके लक्षणों से मेल खाने वाला सत्यापित अस्पताल नहीं मिला। कृपया योग्य डॉक्टर से सलाह लें।',
        found: 'सत्यापित अस्पताल मिले हैं।',
        specialties: 'सुझाए गए चिकित्सा विभाग:',
        error: 'अस्पताल की जानकारी प्राप्त नहीं हो सकी। कृपया दोबारा प्रयास करें।'
      }
    }

    const selectedMessages = messages[language] || messages['en-IN']

    if (cleanSymptoms.length < 2) {
      setRecommendationError(selectedMessages.describe)

      if (speak) {
        speakText(selectedMessages.describe)
      }
      return
    }

    setRecommendationLoading(true)
    setRecommendationError('')
    setRecommendationMessage('')
    setRecommendations([])

    try {
      const response = await fetch(`${API_URL}/recommendations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          symptoms: cleanSymptoms
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Unable to get recommendations.')
      }

      if (data.emergency) {
        setRecommendationMessage(selectedMessages.emergency)

        if (speak) {
          speakText(selectedMessages.emergency)
        }
        return
      }

      const hospitals = data.recommendations || []
      setRecommendations(hospitals)

      if (!hospitals.length) {
        setRecommendationMessage(selectedMessages.noMatch)

        if (speak) {
          speakText(selectedMessages.noMatch)
        }
      } else {
        const count = data.count ?? hospitals.length
        const specialties = (data.specialties || []).join(', ')

        let message

        if (language === 'te-IN') {
          message = `${count} ${selectedMessages.found} ${selectedMessages.specialties} ${specialties}.`
        } else if (language === 'hi-IN') {
          message = `${count} ${selectedMessages.found} ${selectedMessages.specialties} ${specialties}.`
        } else {
          message = `${count} ${selectedMessages.found} ${selectedMessages.specialties} ${specialties}.`
        }

        setRecommendationMessage(message)

        if (speak) {
          const hospitalDetails = hospitals
            .slice(0, 5)
            .map((hospital, index) => {
              if (language === 'te-IN') {
                return `ఆసుపత్రి ${index + 1}: ${hospital.name}, ${hospital.city || ''}.`
              }

              if (language === 'hi-IN') {
                return `अस्पताल ${index + 1}: ${hospital.name}, ${hospital.city || ''}.`
              }

              return `Hospital ${index + 1}: ${hospital.name}, ${hospital.city || ''}.`
            })
            .join(' ')

          speakText(`${message} ${hospitalDetails}`)
        }
      }
    } catch (err) {
      setRecommendationError(selectedMessages.error)

      if (speak) {
        speakText(selectedMessages.error)
      }
    } finally {
      setRecommendationLoading(false)
    }
  }

  const startVoiceSearch = () => {
    stopSpeech()
    setVoiceError('')

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition

    if (!SpeechRecognition) {
      setVoiceError('Voice search is not supported. Please use Google Chrome.')
      return
    }

    const recognition = new SpeechRecognition()

    recognition.lang = language
    recognition.continuous = false
    recognition.interimResults = false

    recognition.onstart = () => {
      setIsListening(true)
    }

    recognition.onend = () => {
      setIsListening(false)
    }

    recognition.onerror = (event) => {
      setIsListening(false)
      setVoiceError(`Voice search error: ${event.error}`)
    }

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript

      setSearch(transcript)

      getRecommendations(normalizeSearch(transcript), {
        speak: true
      })
    }

    try {
      recognition.start()
    } catch (err) {
      setIsListening(false)
      setVoiceError('Unable to start voice search. Please try again.')
    }
  }

  const formatDigitsForSpeech = (value) => {
    const digitWords = {
      '0': 'zero',
      '1': 'one',
      '2': 'two',
      '3': 'three',
      '4': 'four',
      '5': 'five',
      '6': 'six',
      '7': 'seven',
      '8': 'eight',
      '9': 'nine'
    }

    return String(value || '').replace(/\d+/g, (number) =>
      number
        .split('')
        .map((digit) => digitWords[digit])
        .join(' ')
   )
  }


  const speakHospital = (hospital) => {
    const specialties = (hospital.specialties || []).join(', ')

    const address = formatDigitsForSpeech(
      hospital.address || 'Address not available'
    )

    const phone = formatDigitsForSpeech(
      hospital.phone || 'Phone number not available'
    )

    let text

    if (language === 'te-IN') {
      text = `${hospital.name}. ఇది ${hospital.city || 'మీ ప్రాంతంలో'} ఉంది. చిరునామా: ${address}. ఫోన్ నంబర్: ${phone}. వైద్య విభాగాలు: ${specialties || 'వివరాలు అందుబాటులో లేవు'}.`
    } else if (language === 'hi-IN') {
      text = `${hospital.name}. यह ${hospital.city || 'आपके क्षेत्र'} में स्थित है। पता: ${address}। फोन नंबर: ${phone}। चिकित्सा विभाग: ${specialties || 'जानकारी उपलब्ध नहीं है'}।`
    } else {
      text = `${hospital.name}. Located in ${hospital.city || 'your area'}. Address: ${address}. Phone number: ${phone}. Specialties: ${specialties || 'Not specified'}.`
    }

    speakText(text)
  }





  const openDirections = (hospital) => {
    if (hospital.latitude && hospital.longitude) {
      const url = `https://www.google.com/maps/dir/?api=1&destination=${hospital.latitude},${hospital.longitude}`
      window.open(url, '_blank', 'noopener,noreferrer')
      return
    }

    const destination = encodeURIComponent(
      `${hospital.name}, ${hospital.address || ''}, ${hospital.city || ''}`
    )

    window.open(
      `https://www.google.com/maps/search/?api=1&query=${destination}`,
      '_blank',
      'noopener,noreferrer'
    )
  }

  const startEditingHospital = (hospital) => {
    setEditingHospital(hospital)
    setEditError('')

    setEditForm({
      name: hospital.name || '',
      city: hospital.city || '',
      address: hospital.address || '',
      phone: hospital.phone || '',
      specialties: Array.isArray(hospital.specialties)
        ? hospital.specialties.join(', ')
        : hospital.specialties || ''
    })
  }

  const handleEditChange = (event) => {
    const { name, value } = event.target
    setEditForm((previous) => ({
      ...previous,
      [name]: value
    }))
  }

  const updateHospital = async (event) => {
    event.preventDefault()

    if (!editingHospital) return

    setEditLoading(true)
    setEditError('')

    try {
      const {
        data: { session }
      } = await supabase.auth.getSession()

      if (!session?.access_token) {
        throw new Error('Please login again.')
      }

      const payload = {
        ...editForm,
        specialties: editForm.specialties
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      }

      const response = await fetch(
        `${API_URL}/hospitals/${editingHospital.id}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`
          },
          body: JSON.stringify(payload)
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Unable to update hospital')
      }

      setEditingHospital(null)

      await fetchHospitals()
      await fetchAdminHospitals()
    } catch (err) {
      setEditError(err.message || 'Unable to update hospital')
    } finally {
      setEditLoading(false)
    }
  }


const verifyHospital = async (hospital) => {
  try {
    const {
      data: { session }
    } = await supabase.auth.getSession()

    if (!session?.access_token) {
      throw new Error('Please login again.')
    }

    const response = await fetch(
      `${API_URL}/hospitals/${hospital.id}`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          is_verified: true
        })
      }
    )

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.detail || 'Unable to verify hospital')
    }

    await fetchHospitals()
    await fetchAdminHospitals()

    alert(`${hospital.name} verified successfully!`)
  } catch (error) {
    alert(error.message || 'Hospital verification failed')
  }
}


  const filteredHospitals = hospitals.filter((hospital) => {
    const searchText = normalizeSearch(search)

    if (!searchText.trim()) return true

    const searchableText = [
      hospital.name,
      hospital.city,
      hospital.address,
      hospital.phone,
      ...(hospital.specialties || [])
    ]
      .join(' ')
      .toLowerCase()

    return searchableText.includes(searchText.toLowerCase())
  })

  const renderHospitalCard = (hospital) => {
  return (
    <div className="hospital-card" key={hospital.id}>
      <div className="hospital-info">
        <h3>{hospital.name}</h3>

        <p>
          <strong>Location:</strong> {hospital.city}
        </p>

        <p>
          <strong>Address:</strong> {hospital.address}
        </p>

        <p>
          <strong>Specialties:</strong>{" "}
          {(hospital.specialties || []).join(", ") || "Not specified"}
        </p>

        {hospital.phone && (
          <p>
            <strong>Phone:</strong> {hospital.phone}
          </p>
        )}

        <p>
          <strong>Status:</strong>{" "}
          {hospital.is_verified ? "Verified" : "Pending"}
        </p>
      </div>

      <div className="hospital-actions">
        <button onClick={() => openDirections(hospital)}>
          Get Directions
        </button>

        {isSpeaking ? (
          <button onClick={stopSpeech}>
            ⏹ Stop
          </button>
        ) : (
          <button onClick={() => speakHospital(hospital)}>
            🔊 Listen
          </button>
        )}
      </div>
    </div>
  )
}

  if (page === 'admin-login') {
    return (
      <AdminLogin
        onLogin={handleAdminLogin}
        onBack={() => setPage('home')}
      />
    )
  }

  if (page === 'patient-auth') {
    return (
      <PatientAuth
        onLogin={handlePatientLogin}
        onBack={() => setPage('home')}
      />
    )
  }

  if (page === 'patient-dashboard') {
    return (
      <div className="app-container">
        <header className="app-header">
          <h1>HealthConnect AI</h1>
          <button onClick={handlePatientLogout}>Logout</button>
        </header>

        <main className="dashboard-content">
          <h2>Welcome, {patientUser?.user_metadata?.full_name || patientUser?.phone || patientUser?.email || 'Patient'}</h2>

          <p>Find verified hospitals and get specialty recommendations.</p>

          <button onClick={() => setPage('home')}>
            Find Hospitals
          </button>
        </main>
      </div>
    )
  }

  if (page === 'admin') {
    return (
      <div className="app-container admin-container">
        <header className="app-header">
          <h1>HealthConnect AI - Admin Dashboard</h1>
          <button onClick={handleAdminLogout}>Logout</button>
        </header>

        <main className="dashboard-content">
          <h2>Admin Dashboard</h2>

          <div className="admin-stats">
            <div className="stat-card">
              <h3>{adminHospitals.length}</h3>
              <p>Total Hospitals</p>
            </div>

            <div className="stat-card">
              <h3>
                {adminHospitals.filter((hospital) => hospital.is_verified).length}
              </h3>
              <p>Verified Hospitals</p>
            </div>

            <div className="stat-card">
              <h3>
                {adminHospitals.filter((hospital) => !hospital.is_verified).length}
              </h3>
              <p>Pending Hospitals</p>
            </div>
          </div>

          <AddHospital
            onHospitalAdded={async () => {
              await fetchHospitals()
              await fetchAdminHospitals()
            }}
          />


          <div className="admin-management-layout">
            <section className="admin-hospital-section">
              <h2>Hospital Management</h2>

              {adminHospitals.length === 0 ? (
                <p>No hospitals found.</p>
              ) : (
                <div className="hospital-list admin-hospital-grid">
                  {adminHospitals.map((hospital) => (
                    <div className="hospital-card" key={hospital.id}>
                      <h3>{hospital.name}</h3>
                      <p>{hospital.city}</p>
                      <p>{hospital.address}</p>
                      <p>
                        Status:{' '}
                        {hospital.is_verified ? 'Verified' : 'Pending'}
                      </p>

                      <button onClick={() => startEditingHospital(hospital)}>
                        Edit Hospital
                      </button>
                      {!hospital.is_verified && (
  <button
    onClick={() => verifyHospital(hospital)}
    className="verify-hospital-btn"
  >
    Verify Hospital
  </button>
)}
                    </div>
                  ))}
                </div>
               )}
             </section>

             {editingHospital && (
               <aside className="edit-hospital-form">
                 <h2>Edit Hospital</h2>

                 <form onSubmit={updateHospital}>
                   <input
                     name="name"
                     value={editForm.name}
                     onChange={handleEditChange}
                     placeholder="Hospital Name"
                     required
                    />

                    <input
                      name="city"
                      value={editForm.city}
                      onChange={handleEditChange}
                      placeholder="City"
                    />

                    <input
                      name="address"
                      value={editForm.address}
                      onChange={handleEditChange}
                      placeholder="Address"
                     />

                     <input
                       name="phone"
                       value={editForm.phone}
                       onChange={handleEditChange}
                       placeholder="Phone"
                      />

                      <input
                        name="specialties"
                        value={editForm.specialties}
                        onChange={handleEditChange}
                        placeholder="Specialties (comma separated)"
                       />

                       {editError && <p className="error-message">{editError}</p>}

                       <button type="submit" disabled={editLoading}>
                         {editLoading ? 'Saving...' : 'Save Changes'}
                       </button>

                       <button
                         type="button"
                         onClick={() => setEditingHospital(null)}
                       >
                         Cancel
                        </button>
                       </form>
                      </aside>
                     )}
                   </div>



        </main>
      </div>
    )
  }

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>HealthConnect AI</h1>

        <nav>
          <button onClick={() => setPage('home')}>Home</button>
          <button onClick={() => setPage('patient-auth')}>Patient Login</button>
          <button onClick={() => setPage('admin-login')}>Admin Login</button>
        </nav>
      </header>

      <main className="home-content">
        <section className="hero-section">
          <h2>Find the Right Hospital with HealthConnect AI</h2>
          <p>
            Search verified hospitals and discover specialties based on your
            symptoms.
          </p>
        </section>

        <section className="search-section">
          <h2>Find Hospitals</h2>

          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search hospital, city, or specialty..."
          />

          <button onClick={() => setSearch('')}>
            Clear Search
          </button>

          <div className="voice-search-controls">
            <label htmlFor="voice-language">Voice Language:</label>

            <select
              id="voice-language"
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
            >
              <option value="en-IN">English (India)</option>
              <option value="te-IN">Telugu</option>
              <option value="hi-IN">Hindi</option>
            </select>

            <button
              onClick={startVoiceSearch}
              disabled={isListening}
            >
              {isListening ? 'Listening...' : '🎤 Voice Search'}
            </button>
          </div>

          {voiceError && <p className="error-message">{voiceError}</p>}
        </section>

        <section className="recommendation-section">
          <h2>AI Hospital Recommendations</h2>

          <p>
            Describe your symptoms to find hospitals with matching specialties.
            This tool provides navigation assistance, not a medical diagnosis.
          </p>

          <textarea
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Example: I have chest pain..."
            rows={3}
          />

          <button
            onClick={() => getRecommendations(normalizeSearch(search))}
            disabled={recommendationLoading}
          >
            {recommendationLoading
              ? 'Finding Hospitals...'
              : 'Get AI Recommendations'}
          </button>

          {recommendationError && (
            <p className="error-message">{recommendationError}</p>
          )}

          {recommendationMessage && (
            <p className="recommendation-message">
              {recommendationMessage}
            </p>
          )}

          {recommendations.length > 0 && (
            <div className="recommendation-list">
              {recommendations.map((hospital) =>
                renderHospitalCard(hospital)
              )}
            </div>
          )}
        </section>

        <section className="hospital-section">
          <h2>Verified Hospitals</h2>

          {filteredHospitals.length === 0 ? (
            <p>No verified hospitals found for your search.</p>
          ) : (
            <div className="hospital-list">
              {filteredHospitals.map((hospital) =>
                renderHospitalCard(hospital)
              )}
            </div>
          )}
        </section>
      </main>

      <footer className="app-footer">
        <p>© {new Date().getFullYear()} HealthConnect AI. All rights reserved.</p>
        <p>
          For emergencies in India, call 112 or seek immediate medical care.
        </p>
      </footer>
    </div>
  )
}

export default App
