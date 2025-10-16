const axios = require('axios');

const tenantToken = 'Bearer <JWT>';

async function fetchEdgeConfig(edgeId) {
  const res = await axios.get(`http://localhost:5000/api/edgeConfig/${edgeId}`, {
    headers: { Authorization: tenantToken }
  });
  return res.data;
}
