const express = require('express');
const cors = require('cors');
const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Mock Data
const mockData = {
  projectInfo: {
    voltage: '41W',
    transformerCapacity: '500kVA',
    pvCapacity: '300kW'
  },
  powerMetrics: {
    soc: '5%',
    esCapacity: '60kW/107kWh',
    dcChargePile: '470W',
    acChargePile: '147W'
  },
  electricityUsage: {
    annual: '515.8 kWh',
    monthly: '38.1 kWh',
    daily: '1.5 kWh',
    demand: '364.8 kW'
  },
  renewable: {
    percentage: 19,
    dailyGeneration: '206.5 kWh'
  }
};

// Routes
app.get('/api/dashboard', (req, res) => {
  res.json({
    success: true,
    data: mockData
  });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date() });
});

app.listen(PORT, () => {
  console.log(`🚀 Backend server running on port ${PORT}`);
});
