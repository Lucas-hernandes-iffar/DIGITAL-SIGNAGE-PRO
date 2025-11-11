from flask import Flask, request, jsonify
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from flask_socketio import SocketIO, emit, join_room
from datetime import datetime, timezone, timedelta
import bcrypt
import os
import json
import secrets
from functools import wraps
import threading
import time

app = Flask(__name__)
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'super-secret-key-change-this-in-production')
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///digital_signage.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

# Configuração CORS para desenvolvimento
CORS(app, resources={
    r"/*": {
        "origins": ["http://localhost:3000", "http://127.0.0.1:3000"],
        "methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        "allow_headers": ["Content-Type", "Authorization", "X-Requested-With"],
        "supports_credentials": True,
        "max_age": 3600
    }
})

db = SQLAlchemy(app)

online_clients = {}

# Configuração CORRETA do Socket.IO
socketio = SocketIO(
    app,
    cors_allowed_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    async_mode='threading',
    logger=True,
    engineio_logger=True
)

# Models
class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password_hash = db.Column(db.String(120), nullable=False)
    role = db.Column(db.String(20), nullable=False)
    client_id = db.Column(db.String(50), unique=True, nullable=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    auth_token = db.Column(db.String(100), unique=True, nullable=True)
    token_expires = db.Column(db.DateTime, nullable=True)

class Slide(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    content = db.Column(db.Text)
    type = db.Column(db.String(20), nullable=False)
    media_url = db.Column(db.String(500))
    duration = db.Column(db.Integer, default=10)
    created_by = db.Column(db.Integer, db.ForeignKey('user.id'))
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

class Client(db.Model):
    id = db.Column(db.String(50), primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    status = db.Column(db.String(20), default='offline')
    last_seen = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    current_content = db.Column(db.Integer, db.ForeignKey('slide.id'), nullable=True)
    groups = db.Column(db.String(500), default='[]')
    location = db.Column(db.String(200))
    description = db.Column(db.Text)

class ClientGroup(db.Model):
    id = db.Column(db.String(50), primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

class ClientSlide(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    client_id = db.Column(db.String(50), db.ForeignKey('client.id'))
    slide_id = db.Column(db.Integer, db.ForeignKey('slide.id'))
    assigned_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    assigned_by = db.Column(db.Integer, db.ForeignKey('user.id'))

# Função para verificar clients desconectados
def check_disconnected_clients():
    while True:
        try:
            current_time = datetime.now(timezone.utc)
            disconnected_clients = []
            
            for client_id, last_seen in online_clients.items():
                # Considera offline se não enviou heartbeat por mais de 30 segundos
                if (current_time - last_seen).total_seconds() > 30:
                    disconnected_clients.append(client_id)
            
            # Atualiza status dos clients desconectados
            for client_id in disconnected_clients:
                client = Client.query.filter_by(id=client_id).first()
                if client:
                    client.status = 'offline'
                    db.session.commit()
                    print(f'🔴 Client {client_id} marcado como offline (timeout)')
                del online_clients[client_id]
                
        except Exception as e:
            print(f'❌ Erro ao verificar clients desconectados: {e}')
        
        time.sleep(10)

# Inicia a thread de verificação quando o app iniciar
def start_background_tasks():
    checker_thread = threading.Thread(target=check_disconnected_clients, daemon=True)
    checker_thread.start()
    print("✅ Background task iniciada: verificador de clients online")

# Authentication
def token_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        auth_header = request.headers.get('Authorization', '')
        if not auth_header.startswith('Bearer '):
            return jsonify({'error': 'Token missing'}), 401
        
        token = auth_header.replace('Bearer ', '').strip()
        user = User.query.filter_by(auth_token=token).first()
        
        # CORREÇÃO: Comparação correta de datetime
        if not user or (user.token_expires and user.token_expires.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc)):
            return jsonify({'error': 'Invalid or expired token'}), 401
        
        request.current_user = user
        return f(*args, **kwargs)
    return decorated_function

def generate_auth_token():
    return secrets.token_urlsafe(32)

def initialize_database():
    with app.app_context():
        db.create_all()
        
        # Create admin user
        admin = User.query.filter_by(username='admin').first()
        if not admin:
            admin_password = bcrypt.hashpw(b'admin', bcrypt.gensalt()).decode('utf-8')
            admin = User(
                username='admin',
                password_hash=admin_password,
                role='admin'
            )
            db.session.add(admin)
            
            # # Create sample clients
            # sample_clients = [
            #     Client(id='client-001', name='Recepção Principal', location='Entrada Principal', 
            #            description='Display de boas-vindas', groups='["group-001", "group-003"]'),
            #     Client(id='client-002', name='Sala de Reuniões A', location='1º Andar', 
            #            description='Sala de reuniões executivas', groups='["group-002"]'),
            #     Client(id='client-003', name='Área de Descanso', location='Térreo', 
            #            description='Área de convivência', groups='["group-001"]'),
            #     Client(id='client-004', name='Auditório', location='2º Andar', 
            #            description='Auditório principal', groups='["group-003"]'),
            #     Client(id='client-005', name='Cafeteria', location='Térreo', 
            #            description='Área de alimentação', groups='["group-001"]'),
            # ]
            
            db.session.commit()

# Auth routes
@app.route('/api/auth/login', methods=['POST'])
def login():
    try:
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')
        client_id = data.get('client_id')
        
        print(f"🔐 Login attempt - Username: {username}, Client ID: {client_id}")
        
        if client_id:
            client = Client.query.filter_by(id=client_id).first()
            if client:
                user = User.query.filter_by(client_id=client_id).first()
                if not user:
                    user_password = bcrypt.hashpw(b"default_password", bcrypt.gensalt()).decode('utf-8')
                    user = User(
                        username=f"client_{client_id}",
                        password_hash=user_password,
                        role='client',
                        client_id=client_id
                    )
                    db.session.add(user)
                    db.session.commit()
                
                auth_token = generate_auth_token()
                user.auth_token = auth_token
                user.token_expires = datetime.now(timezone.utc) + timedelta(hours=24)
                db.session.commit()
                
                print(f"✅ Client login successful: {client_id}")
                return jsonify({
                    'access_token': auth_token,
                    'user': {
                        'id': user.id,
                        'username': user.username,
                        'role': user.role,
                        'client_id': user.client_id
                    }
                })
            return jsonify({'error': 'Client ID not found'}), 401
        else:
            user = User.query.filter_by(username=username, role='admin').first()
            if user and bcrypt.checkpw(password.encode('utf-8'), user.password_hash.encode('utf-8')):
                auth_token = generate_auth_token()
                user.auth_token = auth_token
                user.token_expires = datetime.now(timezone.utc) + timedelta(hours=24)
                db.session.commit()
                
                print(f"✅ Admin login successful: {username}")
                return jsonify({
                    'access_token': auth_token,
                    'user': {
                        'id': user.id,
                        'username': user.username,
                        'role': user.role
                    }
                })
        
        return jsonify({'error': 'Invalid credentials'}), 401
        
    except Exception as e:
        print(f"❌ Login error: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500

@app.route('/api/auth/logout', methods=['POST'])
@token_required
def logout():
    try:
        request.current_user.auth_token = None
        request.current_user.token_expires = None
        db.session.commit()
        return jsonify({'message': 'Logged out successfully'})
    except Exception as e:
        print(f"❌ Logout error: {str(e)}")
        return jsonify({'error': 'Logout failed'}), 500
    
# Clients Management Routes
@app.route('/api/clients', methods=['POST'])
@token_required
def create_client():
    try:
        data = request.get_json()
        
        # Gerar ID único para o client
        client_id = f"client-{secrets.token_hex(8)}"
        
        client = Client(
            id=client_id,
            name=data['name'],
            location=data.get('location', ''),
            description=data.get('description', ''),
            groups=json.dumps(data.get('groups', []))
        )
        
        db.session.add(client)
        db.session.commit()
        
        return jsonify({
            'message': 'Client created successfully',
            'client': {
                'id': client.id,
                'name': client.name,
                'location': client.location,
                'description': client.description,
                'groups': json.loads(client.groups),
                'status': client.status,
                'last_seen': client.last_seen.isoformat() if client.last_seen else None
            }
        })
    except Exception as e:
        print(f"❌ Error creating client: {str(e)}")
        return jsonify({'error': 'Failed to create client'}), 500



@app.route('/api/clients/<client_id>', methods=['PUT'])
@token_required
def update_client(client_id):
    try:
        client = Client.query.filter_by(id=client_id).first()
        if not client:
            return jsonify({'error': 'Client not found'}), 404
        
        data = request.get_json()
        
        client.name = data.get('name', client.name)
        client.location = data.get('location', client.location)
        client.description = data.get('description', client.description)
        
        if 'groups' in data:
            client.groups = json.dumps(data['groups'])
        
        db.session.commit()
        
        return jsonify({
            'message': 'Client updated successfully',
            'client': {
                'id': client.id,
                'name': client.name,
                'location': client.location,
                'description': client.description,
                'groups': json.loads(client.groups),
                'status': client.status,
                'last_seen': client.last_seen.isoformat() if client.last_seen else None
            }
        })
    except Exception as e:
        print(f"❌ Error updating client: {str(e)}")
        return jsonify({'error': 'Failed to update client'}), 500

@app.route('/api/clients/<client_id>', methods=['DELETE'])
@token_required
def delete_client(client_id):
    try:
        client = Client.query.filter_by(id=client_id).first()
        if client:
            # Remover assignments deste client
            ClientSlide.query.filter_by(client_id=client_id).delete()
            
            # Remover o client
            db.session.delete(client)
            db.session.commit()
            
            return jsonify({'message': 'Client deleted successfully'})
        return jsonify({'error': 'Client not found'}), 404
    except Exception as e:
        print(f"❌ Error deleting client: {str(e)}")
        return jsonify({'error': 'Failed to delete client'}), 500

# Rota para obter um client específico
@app.route('/api/clients/<client_id>', methods=['GET'])
@token_required
def get_client(client_id):
    try:
        client = Client.query.filter_by(id=client_id).first()
        if client:
            return jsonify({
                'id': client.id,
                'name': client.name,
                'status': client.status,
                'location': client.location,
                'description': client.description,
                'last_seen': client.last_seen.isoformat() if client.last_seen else None,
                'groups': json.loads(client.groups) if client.groups else [],
                'current_content': client.current_content
            })
        return jsonify({'error': 'Client not found'}), 404
    except Exception as e:
        print(f"❌ Error getting client: {str(e)}")
        return jsonify({'error': 'Failed to get client'}), 500

# Slides management
@app.route('/api/slides', methods=['GET'])
@token_required
def get_slides():
    try:
        slides = Slide.query.all()
        return jsonify([{
            'id': slide.id,
            'title': slide.title,
            'content': slide.content,
            'type': slide.type,
            'media_url': slide.media_url,
            'duration': slide.duration,
            'created_at': slide.created_at.isoformat()
        } for slide in slides])
    except Exception as e:
        print(f"❌ Error getting slides: {str(e)}")
        return jsonify({'error': 'Failed to get slides'}), 500

@app.route('/api/slides', methods=['POST'])
@token_required
def create_slide():
    try:
        current_user = request.current_user
        data = request.get_json()
        
        slide = Slide(
            title=data['title'],
            content=data.get('content'),
            type=data['type'],
            media_url=data.get('media_url'),
            duration=data.get('duration', 10),
            created_by=current_user.id
        )
        
        db.session.add(slide)
        db.session.commit()
        
        return jsonify({'message': 'Slide created successfully', 'id': slide.id})
    except Exception as e:
        print(f"❌ Error creating slide: {str(e)}")
        return jsonify({'error': 'Failed to create slide'}), 500

@app.route('/api/slides/<int:slide_id>', methods=['DELETE'])
@token_required
def delete_slide(slide_id):
    try:
        slide = Slide.query.get(slide_id)
        if slide:
            db.session.delete(slide)
            db.session.commit()
            return jsonify({'message': 'Slide deleted successfully'})
        return jsonify({'error': 'Slide not found'}), 404
    except Exception as e:
        print(f"❌ Error deleting slide: {str(e)}")
        return jsonify({'error': 'Failed to delete slide'}), 500
    
@app.route('/api/slides/<int:slide_id>', methods=['GET'])
@token_required
def get_slide(slide_id):
    try:
        slide = Slide.query.get(slide_id)
        if slide:
            return jsonify({
                'id': slide.id,
                'title': slide.title,
                'content': slide.content,
                'type': slide.type,
                'media_url': slide.media_url,
                'duration': slide.duration,
                'created_at': slide.created_at.isoformat()
            })
        return jsonify({'error': 'Slide not found'}), 404
    except Exception as e:
        print(f"❌ Error getting slide: {str(e)}")
        return jsonify({'error': 'Failed to get slide'}), 500

# Clients management
@app.route('/api/clients', methods=['GET'])
@token_required
def get_clients():
    try:
        clients = Client.query.all()
        current_time = datetime.now(timezone.utc)
        
        clients_data = []
        for client in clients:
            # Verifica se o client está online (teve heartbeat nos últimos 30 segundos)
            is_online = (
                client.id in online_clients and 
                (current_time - online_clients[client.id]).total_seconds() <= 30
            )
            
            clients_data.append({
                'id': client.id,
                'name': client.name,
                'status': 'online' if is_online else 'offline',
                'location': client.location,
                'description': client.description,
                'last_seen': client.last_seen.isoformat() if client.last_seen else None,
                'groups': json.loads(client.groups) if client.groups else [],
                'current_content': client.current_content,
                'last_heartbeat': online_clients[client.id].isoformat() if client.id in online_clients else None 
            })
            
        return jsonify(clients_data)
    except Exception as e:
        print(f"❌ Error getting clients: {str(e)}")
        return jsonify({'error': 'Failed to get clients'}), 500

@app.route('/api/clients/<client_id>/slides', methods=['GET'])
@token_required
def get_client_slides(client_id):
    try:
        client_slides = ClientSlide.query.filter_by(client_id=client_id).all()
        slides_data = []
        
        for client_slide in client_slides:
            slide = Slide.query.get(client_slide.slide_id)
            if slide:
                slides_data.append({
                    'id': slide.id,
                    'title': slide.title,
                    'content': slide.content,
                    'type': slide.type,
                    'duration': slide.duration,
                    'assigned_at': client_slide.assigned_at.isoformat()
                })
        
        return jsonify(slides_data)
    except Exception as e:
        print(f"❌ Error getting client slides: {str(e)}")
        return jsonify({'error': 'Failed to get client slides'}), 500

@app.route('/api/clients/<client_id>/slides', methods=['POST'])
@token_required
def assign_slide_to_client(client_id):
    try:
        current_user = request.current_user
        data = request.get_json()
        slide_id = data.get('slide_id')
        
        existing = ClientSlide.query.filter_by(client_id=client_id, slide_id=slide_id).first()
        if existing:
            return jsonify({'error': 'Slide already assigned to client'}), 400
        
        client_slide = ClientSlide(
            client_id=client_id,
            slide_id=slide_id,
            assigned_by=current_user.id
        )
        
        db.session.add(client_slide)
        db.session.commit()
        
        return jsonify({'message': 'Slide assigned to client successfully'})
    except Exception as e:
        print(f"❌ Error assigning slide to client: {str(e)}")
        return jsonify({'error': 'Failed to assign slide'}), 500

@app.route('/api/clients/<client_id>/slides/<int:slide_id>', methods=['DELETE'])
@token_required
def remove_slide_from_client(client_id, slide_id):
    try:
        client_slide = ClientSlide.query.filter_by(client_id=client_id, slide_id=slide_id).first()
        if client_slide:
            db.session.delete(client_slide)
            db.session.commit()
            return jsonify({'message': 'Slide removed from client successfully'})
        return jsonify({'error': 'Assignment not found'}), 404
    except Exception as e:
        print(f"❌ Error removing slide from client: {str(e)}")
        return jsonify({'error': 'Failed to remove slide'}), 500

# Groups management
@app.route('/api/groups', methods=['GET'])
@token_required
def get_groups():
    try:
        groups = ClientGroup.query.all()
        return jsonify([{
            'id': group.id,
            'name': group.name,
            'description': group.description,
            'created_at': group.created_at.isoformat(),
            'client_count': Client.query.filter(Client.groups.contains(f'"{group.id}"')).count()
        } for group in groups])
    except Exception as e:
        print(f"❌ Error getting groups: {str(e)}")
        return jsonify({'error': 'Failed to get groups'}), 500

@app.route('/api/groups', methods=['POST'])
@token_required
def create_group():
    try:
        data = request.get_json()
        
        group = ClientGroup(
            id=f"group-{secrets.token_hex(4)}",
            name=data['name'],
            description=data.get('description', '')
        )
        
        db.session.add(group)
        db.session.commit()
        
        return jsonify({'message': 'Group created successfully', 'id': group.id})
    except Exception as e:
        print(f"❌ Error creating group: {str(e)}")
        return jsonify({'error': 'Failed to create group'}), 500

@app.route('/api/groups/<group_id>', methods=['PUT'])
@token_required
def update_group(group_id):
    try:
        group = ClientGroup.query.filter_by(id=group_id).first()
        if not group:
            return jsonify({'error': 'Group not found'}), 404
        
        data = request.get_json()
        group.name = data.get('name', group.name)
        group.description = data.get('description', group.description)
        
        db.session.commit()
        return jsonify({'message': 'Group updated successfully'})
    except Exception as e:
        print(f"❌ Error updating group: {str(e)}")
        return jsonify({'error': 'Failed to update group'}), 500

@app.route('/api/groups/<group_id>', methods=['DELETE'])
@token_required
def delete_group(group_id):
    try:
        group = ClientGroup.query.filter_by(id=group_id).first()
        if group:
            db.session.delete(group)
            db.session.commit()
            return jsonify({'message': 'Group deleted successfully'})
        return jsonify({'error': 'Group not found'}), 404
    except Exception as e:
        print(f"❌ Error deleting group: {str(e)}")
        return jsonify({'error': 'Failed to delete group'}), 500

@app.route('/api/groups/<group_id>/clients', methods=['GET'])
@token_required
def get_group_clients(group_id):
    try:
        clients = Client.query.filter(Client.groups.contains(f'"{group_id}"')).all()
        return jsonify([{
            'id': client.id,
            'name': client.name,
            'status': client.status,
            'location': client.location
        } for client in clients])
    except Exception as e:
        print(f"❌ Error getting group clients: {str(e)}")
        return jsonify({'error': 'Failed to get group clients'}), 500

@app.route('/api/clients/<client_id>/groups', methods=['PUT'])
@token_required
def update_client_groups(client_id):
    try:
        client = Client.query.filter_by(id=client_id).first()
        if not client:
            return jsonify({'error': 'Client not found'}), 404
        
        data = request.get_json()
        groups = data.get('groups', [])
        client.groups = json.dumps(groups)
        
        db.session.commit()
        return jsonify({'message': 'Client groups updated successfully'})
    except Exception as e:
        print(f"❌ Error updating client groups: {str(e)}")
        return jsonify({'error': 'Failed to update client groups'}), 500

# Content distribution
@app.route('/api/broadcast', methods=['POST'])
@token_required
def broadcast_content():
    data = request.get_json()
    slide_id = data.get('slide_id')
    message = data.get('message')
    duration = data.get('duration', 10)
    
    print(f"📢 Broadcasting slide {slide_id} to all clients")
    
    # Se é uma mensagem de texto simples
    if message:
        socketio.emit('emergency_message', {
            'title': 'BROADCAST',
            'message': message,
            'duration': duration,
            'timestamp': datetime.now(timezone.utc).isoformat()
        })
    # Se é um slide
    elif slide_id:
        socketio.emit('content_update', {
            'slide_id': slide_id,
            'type': 'broadcast',
            'timestamp': datetime.now(timezone.utc).isoformat()
        })
    
    return jsonify({'message': 'Broadcast sent successfully'})

@app.route('/api/send-to-client/<client_id>', methods=['POST'])
@token_required
def send_to_client(client_id):
    data = request.get_json()
    slide_id = data.get('slide_id')
    command = data.get('command')
    
    print(f"📤 Sending to client {client_id}: {data}")
    
    client = Client.query.filter_by(id=client_id).first()
    if client:
        client.current_content = slide_id
        client.last_seen = datetime.now(timezone.utc)
        db.session.commit()
        
        # Preparar dados para enviar
        message_data = {
            'timestamp': datetime.now(timezone.utc).isoformat()
        }
        
        if command == 'start_sequence':
            message_data.update({
                'command': 'start_sequence',
                'slides': data.get('slides', [])
            })
        elif command == 'single_slide':
            message_data.update({
                'command': 'single_slide',
                'slide_id': slide_id
            })
        else:
            # Comportamento padrão para backward compatibility
            message_data.update({
                'slide_id': slide_id
            })
        
        # Enviar via SocketIO para o client específico
        socketio.emit('content_update', message_data, room=client_id)
        
        print(f"✅ Content sent to client {client_id}")
    
    return jsonify({'message': 'Content sent to client'})

@app.route('/api/send-to-group/<group_id>', methods=['POST'])
@token_required
def send_to_group(group_id):
    data = request.get_json()
    slide_id = data.get('slide_id')
    
    print(f"📤 Sending slide {slide_id} to group {group_id}")
    
    clients = Client.query.filter(Client.groups.contains(f'"{group_id}"')).all()
    sent_count = 0
    
    for client in clients:
        client.current_content = slide_id
        client.last_seen = datetime.now(timezone.utc)
        
        # Enviar via SocketIO para cada client do grupo
        socketio.emit('content_update', {
            'slide_id': slide_id,
            'type': 'group',
            'timestamp': datetime.now(timezone.utc).isoformat()
        }, room=client.id)
        
        sent_count += 1
    
    db.session.commit()
    print(f"✅ Content sent to {sent_count} clients in group {group_id}")
    
    return jsonify({'message': f'Content sent to {sent_count} clients in group'})

# Emergency message
@app.route('/api/emergency', methods=['POST'])
@token_required
def send_emergency():
    data = request.get_json()
    title = data.get('title', 'ALERTA')
    message = data.get('message', '')
    duration = data.get('duration', 30)
    
    print(f"🚨 Sending emergency message: {title} - {message}")
    
    socketio.emit('emergency_message', {
        'title': title,
        'message': message,
        'duration': duration,
        'timestamp': datetime.now(timezone.utc).isoformat()
    })
    
    return jsonify({'message': 'Emergency message sent'})

# Stats
@app.route('/api/stats', methods=['GET'])
@token_required
def get_stats():
    try:
        total_clients = Client.query.count()
        
        # Conta clients que tiveram heartbeat nos últimos 30 segundos
        current_time = datetime.now(timezone.utc)
        online_count = 0
        for client_id, last_seen in online_clients.items():
            if (current_time - last_seen).total_seconds() <= 30:
                online_count += 1
        
        total_slides = Slide.query.count()
        total_groups = ClientGroup.query.count()
        
        return jsonify({
            'total_clients': total_clients,
            'online_clients': online_count,
            'offline_clients': total_clients - online_count,
            'total_slides': total_slides,
            'total_groups': total_groups
        })
    except Exception as e:
        print(f'❌ Error getting stats: {e}')
        return jsonify({'error': 'Failed to get stats'}), 500
    
# Health check 
@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({
        'status': 'healthy', 
        'timestamp': datetime.now(timezone.utc).isoformat(),
        'service': 'Digital Signage API',
        'websocket': 'enabled'
    })

# Health check
@app.route('/api/client-heartbeat/<client_id>', methods=['POST'])
def client_heartbeat(client_id):
    try:
        client = Client.query.filter_by(id=client_id).first()
        if client:
            # Atualiza o último heartbeat
            online_clients[client_id] = datetime.now(timezone.utc)
            client.status = 'online'
            client.last_seen = datetime.now(timezone.utc)
            db.session.commit()
            
            return jsonify({'status': 'ok'})
        return jsonify({'error': 'Client not found'}), 404
    except Exception as e:
        print(f'❌ Error in heartbeat: {e}')
        return jsonify({'error': 'Internal server error'}), 500


# SocketIO events
@socketio.on('connect')
def handle_connect():
    print('✅ Client connected:', request.sid)
    emit('connection_established', {'message': 'Connected to server'})

@socketio.on('disconnect')
def handle_disconnect():
    print('❌ Client disconnected:', request.sid)


@socketio.on('client_register')
def handle_client_register(data):
    client_id = data.get('client_id')
    if client_id:
        join_room(client_id)
        client = Client.query.filter_by(id=client_id).first()
        if client:
            # Marca como online e atualiza heartbeat
            online_clients[client_id] = datetime.now(timezone.utc)
            client.status = 'online'
            client.last_seen = datetime.now(timezone.utc)
            db.session.commit()
            print(f'✅ Client {client_id} registered and set to online')
        
        emit('registration_success', {'message': f'Client {client_id} registered'})

@socketio.on_error_default
def default_error_handler(e):
    print('❌ Socket.IO error:', e)

if __name__ == '__main__':
    initialize_database()
    start_background_tasks()
    print("🚀 Digital Signage API running on http://localhost:5000")
    print("🔧 WebSocket Server: ws://localhost:5000")
    print("👤 Admin: admin / admin")
    socketio.run(app, debug=True, host='0.0.0.0', port=5000)