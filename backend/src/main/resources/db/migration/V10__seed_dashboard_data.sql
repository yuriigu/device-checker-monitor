-- ============================================================================
-- Migration V10: Dados iniciais de categorias, unidades, dispositivos,
-- disponibilidade, incidentes e sincronização para o Dashboard
-- ============================================================================

INSERT INTO device_categories (name, slug)
VALUES
    ('Switches', 'switches'),
    ('Roteadores', 'roteadores'),
    ('Servidores', 'servidores'),
    ('Firewalls', 'firewalls'),
    ('Access Points', 'access-points')
ON CONFLICT (slug) DO NOTHING;

-- Garante unidades iniciais caso o banco esteja vazio
INSERT INTO places (name, parent_id, cidr, sla_target)
SELECT 'Matriz São Paulo', NULL, '10.10.0.0/16', 99.50
WHERE NOT EXISTS (SELECT 1 FROM places WHERE LOWER(name) = 'matriz são paulo');

INSERT INTO places (name, parent_id, cidr, sla_target)
SELECT 'Filial Curitiba', NULL, '10.20.0.0/16', 99.00
WHERE NOT EXISTS (SELECT 1 FROM places WHERE LOWER(name) = 'filial curitiba');

INSERT INTO places_address (id, street, number, city, state, zip_code)
SELECT p.id, 'Av. Paulista', '1000', 'São Paulo', 'SP', '01310-100'
FROM places p
WHERE LOWER(p.name) = 'matriz são paulo'
  AND NOT EXISTS (SELECT 1 FROM places_address pa WHERE pa.id = p.id);

INSERT INTO places_address (id, street, number, city, state, zip_code)
SELECT p.id, 'Rua XV de Novembro', '450', 'Curitiba', 'PR', '80020-310'
FROM places p
WHERE LOWER(p.name) = 'filial curitiba'
  AND NOT EXISTS (SELECT 1 FROM places_address pa WHERE pa.id = p.id);

-- Dispositivos iniciais para demonstração caso não existam
INSERT INTO devices (name, id_brand, id_model, ip_address, mac_address, id_place, status, last_seen_at, id_category, created_at, updated_at)
SELECT 'SW-CORE-SP-01',
       (SELECT id FROM brands WHERE name = 'Cisco' LIMIT 1),
       NULL,
       '10.10.1.10',
       '00:1A:2B:3C:4D:01',
       (SELECT id FROM places WHERE LOWER(name) = 'matriz são paulo' LIMIT 1),
       'ONLINE',
       NOW() - INTERVAL '1 minute',
       (SELECT id FROM device_categories WHERE slug = 'switches' LIMIT 1),
       NOW() - INTERVAL '45 days',
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM devices WHERE ip_address = '10.10.1.10');

INSERT INTO devices (name, id_brand, id_model, ip_address, mac_address, id_place, status, last_seen_at, id_category, created_at, updated_at)
SELECT 'SRV-APP-SP-01',
       (SELECT id FROM brands WHERE name = 'Dell' LIMIT 1),
       (SELECT id FROM models WHERE name = 'PowerEdge R740' LIMIT 1),
       '10.10.2.20',
       '00:1A:2B:3C:4D:02',
       (SELECT id FROM places WHERE LOWER(name) = 'matriz são paulo' LIMIT 1),
       'WARNING',
       NOW() - INTERVAL '2 minutes',
       (SELECT id FROM device_categories WHERE slug = 'servidores' LIMIT 1),
       NOW() - INTERVAL '5 days',
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM devices WHERE ip_address = '10.10.2.20');

INSERT INTO devices (name, id_brand, id_model, ip_address, mac_address, id_place, status, last_seen_at, id_category, created_at, updated_at)
SELECT 'FW-EDGE-SP-01',
       (SELECT id FROM brands WHERE name = 'Cisco' LIMIT 1),
       NULL,
       '10.10.0.1',
       '00:1A:2B:3C:4D:03',
       (SELECT id FROM places WHERE LOWER(name) = 'matriz são paulo' LIMIT 1),
       'ONLINE',
       NOW() - INTERVAL '1 minute',
       (SELECT id FROM device_categories WHERE slug = 'firewalls' LIMIT 1),
       NOW() - INTERVAL '10 days',
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM devices WHERE ip_address = '10.10.0.1');

INSERT INTO devices (name, id_brand, id_model, ip_address, mac_address, id_place, status, last_seen_at, id_category, created_at, updated_at)
SELECT 'RT-WAN-CWB-01',
       (SELECT id FROM brands WHERE name = 'HP' LIMIT 1),
       NULL,
       '10.20.0.1',
       '00:1A:2B:3C:4D:04',
       (SELECT id FROM places WHERE LOWER(name) = 'filial curitiba' LIMIT 1),
       'OFFLINE',
       NOW() - INTERVAL '22 minutes',
       (SELECT id FROM device_categories WHERE slug = 'roteadores' LIMIT 1),
       NOW() - INTERVAL '3 days',
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM devices WHERE ip_address = '10.20.0.1');

INSERT INTO devices (name, id_brand, id_model, ip_address, mac_address, id_place, status, last_seen_at, id_category, created_at, updated_at)
SELECT 'AP-ANDAR2-CWB-01',
       (SELECT id FROM brands WHERE name = 'HP' LIMIT 1),
       NULL,
       '10.20.3.15',
       '00:1A:2B:3C:4D:05',
       (SELECT id FROM places WHERE LOWER(name) = 'filial curitiba' LIMIT 1),
       'ONLINE',
       NOW() - INTERVAL '1 minute',
       (SELECT id FROM device_categories WHERE slug = 'access-points' LIMIT 1),
       NOW() - INTERVAL '2 days',
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM devices WHERE ip_address = '10.20.3.15');

-- Amostras de disponibilidade das últimas 48h (hora em hora) + últimos 30 dias (diárias)
INSERT INTO availability_samples (id_place, sampled_at, availability_percent, collected)
SELECT p.id,
       NOW() - (gs.h || ' hours')::INTERVAL,
       CASE
           WHEN gs.h = 9 AND LOWER(p.name) = 'filial curitiba' THEN NULL
           WHEN gs.h IN (6, 7) AND LOWER(p.name) = 'filial curitiba' THEN 94.20
           WHEN gs.h = 14 AND LOWER(p.name) = 'matriz são paulo' THEN 98.40
           ELSE 99.65 + ((gs.h % 3) * 0.10)
       END,
       CASE
           WHEN gs.h = 9 AND LOWER(p.name) = 'filial curitiba' THEN FALSE
           ELSE TRUE
       END
FROM places p
CROSS JOIN generate_series(0, 47) AS gs(h)
WHERE LOWER(p.name) IN ('matriz são paulo', 'filial curitiba')
  AND NOT EXISTS (SELECT 1 FROM availability_samples s WHERE s.id_place = p.id);

INSERT INTO availability_samples (id_place, sampled_at, availability_percent, collected)
SELECT p.id,
       NOW() - (gs.d || ' days')::INTERVAL,
       CASE
           WHEN gs.d = 5 AND LOWER(p.name) = 'filial curitiba' THEN 96.80
           WHEN gs.d = 12 AND LOWER(p.name) = 'matriz são paulo' THEN 98.90
           ELSE 99.55 + ((gs.d % 4) * 0.08)
       END,
       TRUE
FROM places p
CROSS JOIN generate_series(3, 60) AS gs(d)
WHERE LOWER(p.name) IN ('matriz são paulo', 'filial curitiba')
  AND NOT EXISTS (
      SELECT 1 FROM availability_samples s
      WHERE s.id_place = p.id AND s.sampled_at < NOW() - INTERVAL '48 hours'
  );

-- Eventos relacionados à disponibilidade
INSERT INTO availability_events (id_place, occurred_at, title, description, severity)
SELECT (SELECT id FROM places WHERE LOWER(name) = 'filial curitiba' LIMIT 1),
       NOW() - INTERVAL '6 hours',
       'Queda de link WAN principal',
       'Perda de pacotes no roteador RT-WAN-CWB-01 durante troca de rota BGP.',
       'CRITICO'
WHERE NOT EXISTS (SELECT 1 FROM availability_events WHERE title = 'Queda de link WAN principal');

INSERT INTO availability_events (id_place, occurred_at, title, description, severity)
SELECT (SELECT id FROM places WHERE LOWER(name) = 'matriz são paulo' LIMIT 1),
       NOW() - INTERVAL '14 hours',
       'Latência elevada no core',
       'Pico de latência acima de 120ms detectado no SW-CORE-SP-01.',
       'AVISO'
WHERE NOT EXISTS (SELECT 1 FROM availability_events WHERE title = 'Latência elevada no core');

-- Incidentes / tickets prioritários
INSERT INTO incidents (ticket_code, title, description, severity, status, team, id_device, id_place, opened_at, sla_due_at, resolved_at)
SELECT 'INC-1042',
       'Roteador WAN sem resposta ICMP',
       'Roteador RT-WAN-CWB-01 sem resposta ICMP há mais de 20 minutos, impactando conectividade da Filial Curitiba.',
       'CRITICO',
       'IN_PROGRESS',
       'Redes N2',
       d.id,
       d.id_place,
       NOW() - INTERVAL '35 minutes',
       NOW() + INTERVAL '25 minutes',
       NULL
FROM devices d
WHERE d.ip_address = '10.20.0.1'
  AND NOT EXISTS (SELECT 1 FROM incidents WHERE ticket_code = 'INC-1042');

INSERT INTO incidents (ticket_code, title, description, severity, status, team, id_device, id_place, opened_at, sla_due_at, resolved_at)
SELECT 'INC-1041',
       'Uso elevado de CPU no servidor de aplicação',
       'Servidor SRV-APP-SP-01 operando acima de 88% de CPU por mais de 15 minutos consecutivos.',
       'AVISO',
       'IN_PROGRESS',
       'Infraestrutura',
       d.id,
       d.id_place,
       NOW() - INTERVAL '2 hours',
       NOW() + INTERVAL '2 hours',
       NULL
FROM devices d
WHERE d.ip_address = '10.10.2.20'
  AND NOT EXISTS (SELECT 1 FROM incidents WHERE ticket_code = 'INC-1041');

INSERT INTO incidents (ticket_code, title, description, severity, status, team, id_device, id_place, opened_at, sla_due_at, resolved_at)
SELECT 'INC-1038',
       'Interface secundária com flapping intermitente',
       'Porta Gi1/0/24 do SW-CORE-SP-01 apresentou 4 oscilações de link na última hora.',
       'AVISO',
       'OPEN',
       'Redes N1',
       d.id,
       d.id_place,
       NOW() - INTERVAL '4 hours',
       NOW() - INTERVAL '15 minutes',
       NULL
FROM devices d
WHERE d.ip_address = '10.10.1.10'
  AND NOT EXISTS (SELECT 1 FROM incidents WHERE ticket_code = 'INC-1038');

INSERT INTO incidents (ticket_code, title, description, severity, status, team, id_device, id_place, opened_at, sla_due_at, resolved_at)
SELECT 'INC-1035',
       'Atualização de firmware pendente no firewall de borda',
       'Aviso preventivo de versão de firmware desatualizada no FW-EDGE-SP-01.',
       'INFORMATIVO',
       'IN_PROGRESS',
       'Segurança',
       d.id,
       d.id_place,
       NOW() - INTERVAL '1 day',
       NOW() + INTERVAL '2 days',
       NULL
FROM devices d
WHERE d.ip_address = '10.10.0.1'
  AND NOT EXISTS (SELECT 1 FROM incidents WHERE ticket_code = 'INC-1035');

-- Log de sincronização de inventário
INSERT INTO inventory_sync_logs (id_place, synced_at, status)
SELECT NULL, NOW() - INTERVAL '12 minutes', 'SUCCESS'
WHERE NOT EXISTS (SELECT 1 FROM inventory_sync_logs);
