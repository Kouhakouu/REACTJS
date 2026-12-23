'use client';
import React from "react";
import { Layout, Row, Col, Typography } from "antd";
import { BRANCHES, EMAIL, HOTLINE, ONLINE_CHANNELS } from "./contactInfo";

const { Footer } = Layout;
const { Title, Paragraph } = Typography;

const [website, ...socials] = ONLINE_CHANNELS;

const FooterComponent = () => {
    return (
        <Footer style={{ background: "#FFD700", padding: "clamp(28px, 6vw, 40px) clamp(16px, 15vw - 72px, 10%)", color: "#000" }}>
            <Row gutter={[32, 16]} justify="space-around" align="top">
                <Col xs={24} md={7} style={{ textAlign: "left" }}>
                    <Title level={4} style={{ color: "#000", marginBottom: "20px" }}>
                        Câu lạc bộ Toán học muôn màu
                    </Title>
                </Col>

                <Col xs={24} md={10} style={{ paddingLeft: "20px" }}>
                    <Paragraph><strong>Địa chỉ:</strong></Paragraph>
                    {BRANCHES.map(({ address }, i) => <Paragraph key={address}>CS{i + 1}: {address}.</Paragraph>)}
                    <Paragraph><strong>Hotline:</strong> {HOTLINE}</Paragraph>
                </Col>

                <Col xs={24} md={7} style={{ paddingLeft: "20px" }}>
                    <Paragraph><strong>{website.name}:</strong> {website.address}</Paragraph>
                    <Paragraph><strong>Email:</strong> {EMAIL}</Paragraph>
                    {socials.map(({ name, address }) => (
                        <Paragraph key={name}><strong>{name}:</strong> {address}</Paragraph>
                    ))}
                </Col>
            </Row>

            <Row justify="center" style={{ marginTop: "20px" }}>
                <Col>
                    <Paragraph style={{ textAlign: "center", fontSize: "14px", color: "#000" }}>
                        CMATH ©2025 Created by PhongBui
                    </Paragraph>
                </Col>
            </Row>
        </Footer>
    );
};

export default FooterComponent;
