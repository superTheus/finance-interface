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
      name: 'landing',
      component: () => import('@/views/landing/LandingView.vue'),
      beforeEnter: (to) => {
        if (isAuthenticated()) return '/app';
        // O app instalado (PWA) abre em /?source=pwa: leva direto ao login.
        if (to.query.source === 'pwa') return { name: 'login', query: to.query };
        return true;
      },
    },
    {
      path: '/entrar',
      name: 'login',
      component: HomeView,
      beforeEnter: () => isAuthenticated() ? '/app' : true,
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
          next({ name: 'login' });
        } else {
          next();
        }
      }
    }
  ],
})

export default router
