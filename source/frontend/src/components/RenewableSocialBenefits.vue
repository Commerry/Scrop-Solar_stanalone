<template>
  <div class="panel renewable-social-benefits">
    <div class="card-header">
      <span class="header-title">Renewable social benefits</span>
    </div>

    <div class="benefits-grid">
      <div v-for="item in items" :key="item.key" class="benefit-item">
        <img :src="item.img" class="icon-3d-img" :alt="item.label"/>
        <div class="benefit-label">{{ item.label }}</div>
        <div class="benefit-value glow-cyan">{{ item.value }}<small v-if="item.unit">{{ item.unit }}</small></div>
      </div>
    </div>
  </div>
</template>

<script>
import carbonImg       from '../3D-ICON/reduce carbon.svg'
import coalImg         from '../3D-ICON/standard coal.svg'
import treesImg        from '../3D-ICON/trees planted.svg'
import certificatesImg from '../3D-ICON/green certificates.svg'
import config from '../config'
import { usesFeeds } from '../api/feeds'

const num = (v, digits = 0) => v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })

// What this year's solar production of all plants is worth to the environment (API /overview):
// CO2 avoided comes from the backend; coal, trees and certificates are worked out with
// config.benefits
export default {
  name: 'RenewableSocialBenefits',
  mixins: [usesFeeds('overview')],
  computed: {
    items() {
      const o = this.overview
      const b = config.benefits
      const kwh = o && o.solar.yearKwh
      const value = (v, unit, digits = 0) => (o ? { value: num(v, digits), unit } : { value: '–', unit: '' })
      const ton = t => value(t, 't', o && t < 100 ? 1 : 0)
      return [
        { key: 'carbon', label: 'Reduce carbon', img: carbonImg, ...ton(o && o.carbon.yearTon) },
        { key: 'coal', label: 'Standard coal', img: coalImg, ...ton(o && (kwh * b.coalKgPerKwh) / 1000) },
        { key: 'trees', label: 'Trees planted', img: treesImg,
          ...value(o && (o.carbon.yearTon * 1000) / b.treeKgCo2PerYear, 'PCS') },
        { key: 'certificates', label: 'Green certificates', img: certificatesImg,
          ...value(o && Math.floor(kwh / 1000 / b.certificateMwh), 'sheet') }
      ]
    }
  }
}
</script>

<style scoped>
.benefits-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
  gap: 6px;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.benefit-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  padding: 4px;
  min-height: 0;
  overflow: hidden;
  text-align: center;
  background: rgba(0,30,70,0.35);
  border: 1px solid rgba(0,180,255,0.12);
  border-radius: 4px;
}

.icon-3d-img {
  width: auto;
  height: 72%;
  max-height: 112px;
  min-height: 28px;
  object-fit: contain;
  flex-shrink: 1;
  display: block;
  filter: drop-shadow(0 0 6px rgba(0, 200, 255, 0.45));
  transition: filter 0.3s ease;
}
.icon-3d-img:hover {
  filter: drop-shadow(0 0 12px rgba(0, 230, 255, 0.85));
}

.benefit-label {
  font-size: clamp(8px, 3cqw, 12px);
  color: rgba(200, 220, 255, 0.65);
  text-transform: capitalize;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
  flex-shrink: 0;
}

.benefit-value {
  font-size: clamp(10px, 4.4cqw, 17px);
  font-weight: 700;
  white-space: nowrap;
  flex-shrink: 0;
  line-height: 1.2;
}

.benefit-value small {
  margin-left: 0.25em;
  font-size: 0.78em;
  font-weight: 400;
  opacity: 0.8;
}

.glow-cyan {
  color: #00d4ff;
  text-shadow: 0 0 7px rgba(0, 212, 255, 0.95), 0 0 18px rgba(0, 212, 255, 0.55);
}
</style>
