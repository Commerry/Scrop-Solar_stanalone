<template>
  <div class="app-container">
    <DashboardLayout />
  </div>
</template>

<script>
import DashboardLayout from './views/DashboardLayout.vue'

export default {
  name: 'App',
  components: {
    DashboardLayout
  }
}
</script>

<style scoped>
.app-container {
  position: relative;
  width: 100%;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  background: #050810;
}
</style>
