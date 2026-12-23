import React from 'react'
import dynamic from 'next/dynamic'
import type { Floor } from '@/components/tower/types'

const Login = dynamic(() => import('./login'))
const Register = dynamic(() => import('./register'))

export const memberFloor: Floor = {
    path: '/auth',
    name: 'Khu vực thành viên',
    headline: 'Khu vực thành viên',
    lead: 'Đăng nhập nếu đã có tài khoản, hoặc đăng ký tài khoản học sinh mới.',
    look: { wall: '#c9ecff', accent: '#e65385', ground: '#f3c98b', ink: '#0b5fc4' },
    decor: [
        { kind: 'rug', at: [-0.2, 0, 1.3], width: 6.6, color: '#1f6bff' },
        { kind: 'bunting', at: [1.6, 5.6, -3], width: 4.6 },
        { kind: 'sofa', at: [-2.6, 0, 1.5], color: '#ff7a14', scale: 0.8 },
        { kind: 'plant', at: [3.6, 0, -2.2] },
    ],
    groups: [
        {
            items: [
                {
                    id: 'dang-nhap',
                    title: 'Đăng nhập',
                    href: '/auth/login',
                    form: true,
                    prop: { kind: 'door', color: '#e0202f', at: [0.45, 0, -2.4] },
                    detail: <Login />,
                },
                {
                    id: 'dang-ky',
                    title: 'Đăng ký tài khoản học sinh',
                    href: '/auth/register',
                    form: true,
                    prop: { kind: 'idCard', color: '#12a150', at: [2.15, 0, 1], turn: -8 },
                    detail: <Register />,
                },
            ],
        },
    ],
}
