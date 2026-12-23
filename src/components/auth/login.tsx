"use client";
import { Button, Divider, Form, Input, notification } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";
import Link from "next/link";
import { useContext, useEffect } from "react";
import { AuthContext } from "@/library/authContext";
import AuthPage from "./authPage";

const Login = () => {
    const { login } = useContext(AuthContext);
    const [form] = Form.useForm();

    // Đánh thức backend serverless + Neon DB ngay khi mở trang,
    // để lúc người dùng bấm Login thì server đã sẵn sàng (tránh cold start 3-8s)
    useEffect(() => {
        fetch(`${process.env.NEXT_PUBLIC_BACKEND_PORT}/health`).catch(() => { });
    }, []);

    const onFinish = async (values: any) => {
        try {
            const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_PORT}/auth/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(values),
            });
            const data = await response.json();

            if (response.ok && data.token) {
                login(data);
            } else {
                notification.error({
                    message: "Đăng nhập thất bại",
                    description: data.message || "Email hoặc mật khẩu không đúng.",
                });
            }
        } catch (error) {
            console.error("Lỗi kết nối với server");
            notification.error({
                message: "Lỗi kết nối",
                description: "Không thể kết nối đến server. Vui lòng thử lại sau.",
            });
        }
    };

    return (
        <AuthPage>
            <Form
                form={form}
                name="basic"
                onFinish={onFinish}
                autoComplete="off"
                layout="vertical"
            >
                <Form.Item
                    label="Email"
                    name="email"
                    rules={[{ required: true, message: "Vui lòng nhập email." }]}
                >
                    <Input />
                </Form.Item>

                <Form.Item
                    label="Mật khẩu"
                    name="password"
                    rules={[{ required: true, message: "Vui lòng nhập mật khẩu." }]}
                >
                    <Input.Password />
                </Form.Item>

                <Form.Item>
                    <Button type="primary" htmlType="submit" size="large" block>
                        Đăng nhập
                    </Button>
                </Form.Item>
            </Form>
            <Link href={"/homepage"}>
                <ArrowLeftOutlined /> Quay lại trang chủ
            </Link>
            <Divider />
            <div style={{ textAlign: "center" }}>
                Chưa có tài khoản? <Link href={"/auth/register"}>Đăng ký tại đây</Link>
            </div>
        </AuthPage>
    );
};

export default Login;
