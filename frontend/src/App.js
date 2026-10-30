import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';

function App() {
  // Auth state
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')) || null);
  const [authView, setAuthView] = useState('login');

  // Auth form inputs
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('buyer'); // maps to Customer
  const [authError, setAuthError] = useState('');

  // Property state
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Search and Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('All');

  // Property form state (Create / Edit)
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [location, setLocation] = useState('');
  const [type, setType] = useState('Apartment');
  const [imageUrl, setImageUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Inquiry state
  const [inquiryPropertyId, setInquiryPropertyId] = useState(null);
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [inquiriesList, setInquiriesList] = useState([]);

  // M-Pesa Payment state per property
  const [paymentPropertyId, setPaymentPropertyId] = useState(null);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('10000'); // Default deposit
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState('');

  // Helper to safely resolve current user ID (supports both .id and ._id)
  const currentUserId = user?.id || user?._id;

  // Fetch properties from backend
  const fetchProperties = () => {
    axios.get('/api/properties')
      .then(res => {
        setProperties(res.data);
        setLoading(false);
      })
      .catch(err => {
        setError('Failed to fetch properties from server');
        setLoading(false);
      });
  };

  // Fetch customer inquiries (Staff/Admin)
  const fetchInquiries = () => {
    axios.get('/api/inquiries')
      .then(res => setInquiriesList(res.data))
      .catch(err => console.log('Error fetching inquiries:', err));
  };

  useEffect(() => {
    if (token) {
      fetchProperties();
      if (user?.role === 'agent' || user?.role === 'admin') {
        fetchInquiries();
      }
    }
  }, [token, user]);

  // Handle Login
  const handleLogin = (e) => {
    e.preventDefault();
    setAuthError('');
    axios.post('/api/auth/login', { email, password })
      .then(res => {
        setToken(res.data.token);
        setUser(res.data.user);
        localStorage.setItem('token', res.data.token);
        localStorage.setItem('user', JSON.stringify(res.data.user));
      })
      .catch(err => {
        setAuthError(err.response?.data?.message || 'Login failed');
      });
  };

  // Handle Register
  const handleRegister = (e) => {
    e.preventDefault();
    setAuthError('');
    axios.post('/api/auth/register', { name, email, password, role })
      .then(res => {
        alert('Registration successful! Please log in.');
        setAuthView('login');
      })
      .catch(err => {
        setAuthError(err.response?.data?.message || 'Registration failed');
      });
  };

  // Handle Logout
  const handleLogout = () => {
    setToken('');
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  };

  // Populate form for Edit (Update)
  const handleEditClick = (property) => {
    setEditingId(property._id);
    setTitle(property.title);
    setDescription(property.description || '');
    setPrice(property.price);
    setLocation(property.location);
    setType(property.type);
    setImageUrl(property.images && property.images.length > 0 ? property.images[0] : '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setPrice('');
    setLocation('');
    setImageUrl('');
  };

  // Handle Create or Update submission with bulletproof user ID resolution
  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitting(true);

    const propertyData = {
      title,
      description,
      price: Number(price),
      location,
      type,
      images: imageUrl ? [imageUrl] : ['https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=600&q=80'],
      agent: currentUserId
    };

    if (editingId) {
      axios.put(`/api/properties/${editingId}`, {
        ...propertyData,
        requestingUserId: currentUserId,
        requestingUserRole: user?.role
      })
        .then(() => {
          cancelEdit();
          setSubmitting(false);
          fetchProperties();
        })
        .catch((err) => {
          console.error('Update Error:', err.response?.data);
          alert(err.response?.data?.message || 'Error updating property');
          setSubmitting(false);
        });
    } else {
      axios.post('/api/properties', propertyData)
        .then(() => {
          cancelEdit();
          setSubmitting(false);
          fetchProperties();
        })
        .catch((err) => {
          console.error('Create Error:', err.response?.data);
          alert(err.response?.data?.message || 'Error creating property');
          setSubmitting(false);
        });
    }
  };

  // Handle Delete with bulletproof user ID resolution
  const handleDelete = (id) => {
    if (window.confirm('Are you sure you want to delete this listing?')) {
      axios.delete(`/api/properties/${id}`, {
        data: {
          requestingUserId: currentUserId,
          requestingUserRole: user?.role
        }
      })
        .then(() => fetchProperties())
        .catch((err) => alert(err.response?.data?.message || 'Error deleting property'));
    }
  };

  // Handle Inquiry Submission
  const handleSendInquiry = (e, propertyId) => {
    e.preventDefault();
    axios.post('/api/inquiries', {
      property: propertyId,
      user: currentUserId,
      message: inquiryMessage
    })
    .then(() => {
      alert('Inquiry submitted successfully!');
      setInquiryPropertyId(null);
      setInquiryMessage('');
    })
    .catch((err) => {
      alert(err.response?.data?.message || 'Error sending inquiry');
    });
  };

  // Handle Inquiry Status Update (Staff/Admin)
  const handleInquiryStatusChange = (inquiryId, newStatus) => {
    axios.put(`/api/inquiries/${inquiryId}/status`, { status: newStatus })
      .then(() => fetchInquiries())
      .catch(err => console.log('Error updating status:', err));
  };

  // Handle M-Pesa STK Push Payment
  const handleMpesaPay = (e, propertyId) => {
    e.preventDefault();
    setPaymentLoading(true);
    setPaymentStatus('Initiating STK Push...');

    axios.post('/api/payment/stkpush', {
      phone: phoneNumber,
      amount: paymentAmount,
      propertyId: propertyId,
      userId: currentUserId
    })
    .then(res => {
      setPaymentStatus('STK Push sent! Please enter your M-Pesa PIN on your phone.');
      setPaymentLoading(false);
    })
    .catch(err => {
      console.error('Payment Error:', err);
      setPaymentStatus(err.response?.data?.message || 'Payment initiation failed.');
      setPaymentLoading(false);
    });
  };

  // Reports Generation
  const generateReport = () => {
    const reportDate = new Date().toLocaleDateString();
    let reportContent = `ESTATEFLOW SYSTEM REPORT\nGenerated on: ${reportDate}\nUser: ${user?.name} (${user?.role})\n-------------------------------------\n\n`;
    properties.forEach((p, index) => {
      reportContent += `${index + 1}. Title: ${p.title}\n   Location: ${p.location}\n   Type: ${p.type}\n   Price: Ksh ${p.price?.toLocaleString()}\n\n`;
    });

    const blob = new Blob([reportContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `EstateFlow_Report_${reportDate.replace(/\//g, '-')}.txt`;
    link.click();
  };

  // Filtered Properties Logic
  const filteredProperties = properties.filter(property => {
    const matchesSearch = 
      property.title?.toLowerCase().includes(searchQuery.toLowerCase()) || 
      property.location?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = filterType === 'All' || property.type === filterType;
    return matchesSearch && matchesType;
  });

  // Calculated Analytics
  const totalListings = properties.length;
  const totalValue = properties.reduce((sum, p) => sum + (p.price || 0), 0);
  const avgPrice = totalListings > 0 ? Math.round(totalValue / totalListings) : 0;

  // IF NOT LOGGED IN: Show Login/Register Screen
  if (!token) {
    return (
      <div style={{ fontFamily: 'Arial, sans-serif', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: '#f4f6f8', padding: '20px' }}>
        <div style={{ background: 'white', padding: '30px', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', width: '100%', maxWidth: '400px' }}>
          <h1 style={{ textAlign: 'center', color: '#2c3e50', marginBottom: '20px' }}>🏠 EstateFlow</h1>
          
          <div style={{ display: 'flex', marginBottom: '20px', borderBottom: '1px solid #ddd' }}>
            <button 
              onClick={() => { setAuthView('login'); setAuthError(''); }}
              style={{ flex: 1, padding: '10px', background: authView === 'login' ? '#27ae60' : 'transparent', color: authView === 'login' ? 'white' : '#333', border: 'none', cursor: 'pointer', fontWeight: 'bold' }}
            >
              Login
            </button>
            <button 
              onClick={() => { setAuthView('register'); setAuthError(''); }}
              style={{ flex: 1, padding: '10px', background: authView === 'register' ? '#27ae60' : 'transparent', color: authView === 'register' ? 'white' : '#333', border: 'none', cursor: 'pointer', fontWeight: 'bold' }}
            >
              Register
            </button>
          </div>

          {authError && <p style={{ color: '#e74c3c', background: '#fdeeda', padding: '10px', borderRadius: '4px', fontSize: '14px' }}>{authError}</p>}

          {authView === 'login' ? (
            <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <input type="email" placeholder="Email Address" value={email} onChange={e => setEmail(e.target.value)} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
              <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
              <button type="submit" style={{ padding: '10px', background: '#27ae60', color: 'white', border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer' }}>Login</button>
            </form>
          ) : (
            <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <input type="text" placeholder="Full Name" value={name} onChange={e => setName(e.target.value)} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
              <input type="email" placeholder="Email Address" value={email} onChange={e => setEmail(e.target.value)} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
              <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
              <select value={role} onChange={e => setRole(e.target.value)} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
                <option value="buyer">Customer (Buyer)</option>
                <option value="agent">Staff (Agent)</option>
              </select>
              <button type="submit" style={{ padding: '10px', background: '#27ae60', color: 'white', border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer' }}>Register Account</button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const isStaffOrAdmin = user?.role === 'agent' || user?.role === 'admin';
  const isAdmin = user?.role === 'admin';

  return (
    <div style={{ fontFamily: 'Arial, sans-serif', padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #ddd', paddingBottom: '10px', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h1 style={{ color: '#2c3e50', margin: 0 }}>🏠 EstateFlow Portal</h1>
          <p style={{ margin: '5px 0 0 0', color: '#7f8c8d' }}>
            Logged in as: <b>{user?.name}</b> <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '2px 6px', borderRadius: '4px', fontSize: '11px', textTransform: 'uppercase' }}>{user?.role === 'agent' ? 'Staff' : user?.role === 'buyer' ? 'Customer' : user?.role}</span>
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          {isStaffOrAdmin && (
            <button onClick={generateReport} style={{ padding: '8px 15px', background: '#3498db', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
              📄 Generate Report
            </button>
          )}
          <button onClick={handleLogout} style={{ padding: '8px 15px', background: '#e74c3c', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
            Logout
          </button>
        </div>
      </header>

      {/* ADMIN ANALYTICS DASHBOARD */}
      {isAdmin && (
        <section style={{ background: '#1e293b', color: 'white', padding: '20px', borderRadius: '8px', marginBottom: '30px' }}>
          <h3 style={{ margin: '0 0 15px 0', color: '#38bdf8' }}>📊 Admin Analytics Dashboard</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
            <div style={{ background: '#334155', padding: '15px', borderRadius: '6px' }}>
              <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>Total Active Listings</p>
              <h2 style={{ margin: '5px 0 0 0', color: '#38bdf8' }}>{totalListings}</h2>
            </div>
            <div style={{ background: '#334155', padding: '15px', borderRadius: '6px' }}>
              <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>Total Portfolio Value</p>
              <h2 style={{ margin: '5px 0 0 0', color: '#4ade80' }}>Ksh {totalValue.toLocaleString()}</h2>
            </div>
            <div style={{ background: '#334155', padding: '15px', borderRadius: '6px' }}>
              <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>Average Property Price</p>
              <h2 style={{ margin: '5px 0 0 0', color: '#facc15' }}>Ksh {avgPrice.toLocaleString()}</h2>
            </div>
          </div>
        </section>
      )}

      {/* STAFF & ADMIN: INCOMING CUSTOMER INQUIRIES */}
      {isStaffOrAdmin && (
        <section style={{ background: '#ffffff', padding: '20px', borderRadius: '8px', marginBottom: '30px', border: '1px solid #cbd5e1', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
            <h3 style={{ margin: 0, color: '#1e293b' }}>📩 Customer Inquiries ({inquiriesList.length})</h3>
            <button onClick={fetchInquiries} style={{ background: '#e2e8f0', border: 'none', padding: '5px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>🔄 Refresh</button>
          </div>

          {inquiriesList.length === 0 ? (
            <p style={{ color: '#64748b', fontStyle: 'italic', margin: 0 }}>No customer inquiries received yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '280px', overflowY: 'auto' }}>
              {inquiriesList.map((inq) => (
                <div key={inq._id} style={{ padding: '12px', background: '#f8fafc', borderRadius: '6px', borderLeft: `4px solid ${inq.status === 'resolved' ? '#22c55e' : inq.status === 'contacted' ? '#eab308' : '#3b82f6'}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap', gap: '5px' }}>
                    <strong>👤 {inq.user?.name || 'Customer'} ({inq.user?.email || 'N/A'})</strong>
                    <span style={{ fontSize: '12px', background: '#e2e8f0', padding: '2px 8px', borderRadius: '4px' }}>
                      🏠 Property: {inq.property?.title || 'Listing'}
                    </span>
                  </div>
                  <p style={{ margin: '0 0 8px 0', fontSize: '14px', color: '#334155' }}>"{inq.message}"</p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '11px', color: '#64748b' }}>Status:</span>
                    <select 
                      value={inq.status || 'pending'} 
                      onChange={(e) => handleInquiryStatusChange(inq._id, e.target.value)}
                      style={{ fontSize: '12px', padding: '2px 6px', borderRadius: '4px', border: '1px solid #ccc' }}
                    >
                      <option value="pending">Pending</option>
                      <option value="contacted">Contacted</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* STAFF & ADMINS: CREATE / UPDATE FORM */}
      {isStaffOrAdmin && (
        <section style={{ background: '#f8f9fa', padding: '20px', borderRadius: '8px', marginBottom: '30px', border: '1px solid #e1e8ed' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
            <h3 style={{ margin: 0, color: '#2c3e50' }}>
              {editingId ? '✏️ Edit Property Listing' : '➕ Add New Property Listing'}
            </h3>
            {editingId && (
              <button onClick={cancelEdit} style={{ background: '#7f8c8d', color: 'white', border: 'none', padding: '5px 10px', borderRadius: '4px', cursor: 'pointer' }}>
                Cancel Edit
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
            <input type="text" placeholder="Property Title" value={title} onChange={e => setTitle(e.target.value)} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
            <input type="text" placeholder="Location (e.g. Westlands, Nairobi)" value={location} onChange={e => setLocation(e.target.value)} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
            <input type="number" placeholder="Price (Ksh)" value={price} onChange={e => setPrice(e.target.value)} required style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} />
            <select value={type} onChange={e => setType(e.target.value)} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
              <option value="Apartment">Apartment</option>
              <option value="House">House</option>
              <option value="Villa">Villa</option>
              <option value="Commercial">Commercial</option>
            </select>
            <input type="text" placeholder="Image URL (e.g. Unsplash link)" value={imageUrl} onChange={e => setImageUrl(e.target.value)} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc', gridColumn: '1 / -1' }} />
            <input type="text" placeholder="Short Description" value={description} onChange={e => setDescription(e.target.value)} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc', gridColumn: '1 / -1' }} />
            <button type="submit" disabled={submitting} style={{ padding: '10px 20px', background: editingId ? '#f39c12' : '#27ae60', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', gridColumn: '1 / -1' }}>
              {submitting ? 'Saving...' : editingId ? 'Update Listing' : 'Publish Listing'}
            </button>
          </form>
        </section>
      )}

      {/* SEARCH AND FILTER BAR */}
      <section style={{ background: '#e2e8f0', padding: '15px', borderRadius: '8px', marginBottom: '25px', display: 'flex', gap: '15px', flexWrap: 'wrap' }}>
        <input 
          type="text" 
          placeholder="🔍 Search by title or location..." 
          value={searchQuery} 
          onChange={e => setSearchQuery(e.target.value)} 
          style={{ flex: 1, minWidth: '240px', padding: '10px', borderRadius: '4px', border: '1px solid #cbd5e1' }} 
        />
        <select 
          value={filterType} 
          onChange={e => setFilterType(e.target.value)} 
          style={{ padding: '10px', borderRadius: '4px', border: '1px solid #cbd5e1', minWidth: '150px' }}
        >
          <option value="All">All Types</option>
          <option value="Apartment">Apartment</option>
          <option value="House">House</option>
          <option value="Villa">Villa</option>
          <option value="Commercial">Commercial</option>
        </select>
      </section>

      {/* PROPERTY LISTINGS */}
      <main>
        <h2 style={{ color: '#2c3e50' }}>
          {isStaffOrAdmin ? 'Manage Property Listings' : 'Available Properties for Browsing'}
        </h2>
        {loading && <p>Loading properties...</p>}
        {error && <p style={{ color: 'red' }}>{error}</p>}
        
        {!loading && !error && filteredProperties.length === 0 && (
          <p style={{ color: '#7f8c8d', fontStyle: 'italic' }}>No properties found matching your search or filter.</p>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px', marginTop: '20px' }}>
          {filteredProperties.map(property => {
            const propertyAgentId = property.agent?._id || property.agent;
            const isOwner = propertyAgentId && propertyAgentId.toString() === currentUserId;
            const canManage = isAdmin || (user?.role === 'agent' && isOwner);

            return (
              <div key={property._id} style={{ border: '1px solid #e1e8ed', borderRadius: '8px', overflow: 'hidden', background: 'white', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <img 
                    src={property.images && property.images.length > 0 ? property.images[0] : 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=600&q=80'} 
                    alt={property.title} 
                    style={{ width: '100%', height: '180px', objectFit: 'cover' }}
                    onError={(e) => { e.target.onerror = null; e.target.src='https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=600&q=80'; }}
                  />
                  <div style={{ padding: '15px' }}>
                    <span style={{ fontSize: '12px', background: '#e0f2fe', color: '#0369a1', padding: '3px 8px', borderRadius: '4px', fontWeight: 'bold' }}>{property.type}</span>
                    <h3 style={{ margin: '10px 0 5px 0', color: '#333' }}>{property.title}</h3>
                    <p style={{ margin: '5px 0', color: '#555' }}>📍 {property.location}</p>
                    <p style={{ margin: '5px 0', fontWeight: 'bold', color: '#27ae60', fontSize: '18px' }}>Ksh {property.price?.toLocaleString()}</p>
                    <p style={{ margin: '10px 0 0 0', fontSize: '14px', color: '#666' }}>{property.description}</p>
                  </div>
                </div>

                {/* ACTION BUTTONS WITH OWNERSHIP CONTROL */}
                <div style={{ padding: '0 15px 15px 15px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {canManage ? (
                    <>
                      <button onClick={() => handleEditClick(property)} style={{ width: '100%', padding: '8px', background: '#f39c12', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
                        Edit Listing
                      </button>
                      <button onClick={() => handleDelete(property._id)} style={{ width: '100%', padding: '8px', background: '#e74c3c', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
                        Delete Listing
                      </button>
                    </>
                  ) : isStaffOrAdmin ? (
                    <p style={{ margin: 0, fontSize: '12px', color: '#7f8c8d', textAlign: 'center', fontStyle: 'italic' }}>
                      Listed by: {property.agent?.name || 'Another Staff Member'}
                    </p>
                  ) : (
                    <div>
                      {/* Inquiry Section */}
                      {inquiryPropertyId === property._id ? (
                        <form onSubmit={(e) => handleSendInquiry(e, property._id)} style={{ marginTop: '10px' }}>
                          <textarea 
                            placeholder="Write your inquiry to staff..." 
                            value={inquiryMessage} 
                            onChange={(e) => setInquiryMessage(e.target.value)} 
                            required 
                            style={{ width: '100%', height: '60px', padding: '5px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }}
                          />
                          <div style={{ display: 'flex', gap: '5px', marginTop: '5px' }}>
                            <button type="submit" style={{ flex: 1, padding: '6px', background: '#27ae60', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Send</button>
                            <button type="button" onClick={() => setInquiryPropertyId(null)} style={{ flex: 1, padding: '6px', background: '#95a5a6', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cancel</button>
                          </div>
                        </form>
                      ) : (
                        <button onClick={() => setInquiryPropertyId(property._id)} style={{ width: '100%', padding: '8px', background: '#2980b9', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', marginBottom: '6px' }}>
                          📩 Contact Staff / Inquire
                        </button>
                      )}

                      {/* M-Pesa Payment Section */}
                      {paymentPropertyId === property._id ? (
                        <form onSubmit={(e) => handleMpesaPay(e, property._id)} style={{ marginTop: '8px', background: '#f8f9fa', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }}>
                          <p style={{ margin: '0 0 6px 0', fontSize: '12px', fontWeight: 'bold', color: '#27ae60' }}>📲 M-Pesa Deposit Checkout</p>
                          <input 
                            type="tel" 
                            placeholder="Phone (e.g. 254712345678)" 
                            value={phoneNumber} 
                            onChange={(e) => setPhoneNumber(e.target.value)} 
                            required 
                            style={{ width: '100%', padding: '6px', marginBottom: '6px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }}
                          />
                          <input 
                            type="number" 
                            placeholder="Deposit Amount (KES)" 
                            value={paymentAmount} 
                            onChange={(e) => setPaymentAmount(e.target.value)} 
                            required 
                            style={{ width: '100%', padding: '6px', marginBottom: '6px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }}
                          />
                          <div style={{ display: 'flex', gap: '5px' }}>
                            <button type="submit" disabled={paymentLoading} style={{ flex: 1, padding: '6px', background: '#27ae60', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
                              {paymentLoading ? 'Sending...' : 'Pay Deposit'}
                            </button>
                            <button type="button" onClick={() => { setPaymentPropertyId(null); setPaymentStatus(''); }} style={{ padding: '6px 10px', background: '#95a5a6', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>X</button>
                          </div>
                          {paymentStatus && <p style={{ fontSize: '11px', marginTop: '6px', color: '#333' }}>{paymentStatus}</p>}
                        </form>
                      ) : (
                        <button onClick={() => { setPaymentPropertyId(property._id); setPaymentStatus(''); }} style={{ width: '100%', padding: '8px', background: '#27ae60', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
                          💳 Pay a Deposit to Secure Property
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}

export default App;