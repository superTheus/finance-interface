import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import AppView from '@/views/app/AppView.vue'
import { Routers } from '@/constants/routers';

function isAuthenticated() {
  return !!sessionStorage.getItem('user');
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/documentacao',
      name: 'documentacao-publica',
      component: () => import('@/views/docs/DocsPublicView.vue'),
    },
    {
      path: '/google-callback',
      name: 'google-callback',
      component: () => import('@/views/GoogleCallbackView.vue'),
    },
    {
      path: '/',
      name: 'home',
      component: HomeView,
      beforeEnter: (to, from, next) => {
        if (isAuthenticated()) {
          next('/app');
        } else {
          next();
        }
      }
    },
    {
      path: '/registrar',
      name: 'registrar',
      component: HomeView,
      beforeEnter: () => isAuthenticated() ? '/app' : true,
    },
    {
      path: '/app',
      name: 'app',
      component: AppView,
      redirect: '/app/dashboards',
      children: [
        ...Routers,
        {
          path: 'documentacao',
          name: 'Documentação',
          component: () => import('@/views/docs/DocsView.vue'),
        },
        {
          path: 'profile',
          name: 'Perfil',
          component: () => import('@/views/app/Profile/ProfileView.vue'),
        },
      ],
      beforeEnter: (to, from, next) => {
        if (!isAuthenticated()) {
          next('/');
        } else {
          next();
        }
      }
    }
  ],
})

export default router
