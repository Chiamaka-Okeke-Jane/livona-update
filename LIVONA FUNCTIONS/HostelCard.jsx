import { useNavigate } from 'react-router-dom';
import StarRating from './StarRating';
import StoryStrip from './StoryStrip';
import {
    Wifi,
    ShieldCheck,
    Droplets,
    Zap,
    Shirt,
    Dumbbell,
    Car,
    Wind
} from 'lucide-react';
import FavoriteButton from '../../../components/common/FavoriteButton';

function HostelCard({ id, hostelName, hostelType, hostelPrice, hostelImage, availability, amenities = [], roomType, isFavorite, onToggle }) {
    const navigate = useNavigate();

    const amenityIcons = {
        wifi: <Wifi size={16} />,
        security: <ShieldCheck size={16} />,
        water: <Droplets size={16} />,
        power: <Zap size={16} />,
        laundry: <Shirt size={16} />,
        gym: <Dumbbell size={16} />,
        parking: <Car size={16} />,
        ac: <Wind size={16} />
    };

    const handleViewDeal = () => {
        navigate(`/student/hostels/${id}`, { state: { selectedRoomType: roomType, selectedPrice: hostelPrice } });
    };

    return (
        <div className="hostel-card">
            <div className="hostel-image-container" style={{ position: 'relative' }}>
                <div className="hostel-img" style={{ backgroundImage: `url(${hostelImage || '/default-hostel.png'})`, backgroundSize: 'cover', backgroundPosition: 'center' }}></div>
                <FavoriteButton
                    isFavorite={isFavorite}
                    onToggle={onToggle}
                    className="absolute-favorite-btn"
                    style={{ position: 'absolute', top: '10px', left: '10px' }}
                />
            </div>
            {/* Student Stories Strip */}
            <StoryStrip hostelId={id} entityName={hostelName} />
            <div className="hostel-info">
                <h4 className="hostel-name">{hostelName}</h4>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    {roomType ? (
                        <p className="hostel-type" style={{ margin: 0, fontWeight: 'bold', color: '#2D6A4F' }}>{roomType}</p>
                    ) : (
                        <p className="hostel-type" style={{ margin: 0 }}>{hostelType}</p>
                    )}
                </div>
                <p className="hostel-price"><span style={{ fontWeight: "bold" }}>N{hostelPrice}</span>/Month</p>

                <div className="hostel-amenities-preview" style={{ display: 'flex', gap: '8px', margin: '8px 0', fontSize: '14px' }}>
                    {amenities && amenities.length > 0 ? (
                        amenities.slice(0, 5).map(amenity => (
                            <span key={amenity} title={amenity}>{amenityIcons[amenity] || '✨'}</span>
                        ))
                    ) : (
                        <span style={{ color: '#999', fontSize: '12px' }}>Standard Amenities</span>
                    )}
                </div>

                <StarRating />
                <div className="hostel-footer">
                    <span className={`availability-tag ${(availability?.toLowerCase().includes('left') || availability?.toLowerCase().includes('space')) ? 'urgent' : ''}`}>
                        {availability || "Available"}
                    </span>
                    <button className="view-deal-btn" onClick={handleViewDeal}>View Deal</button>
                </div>
            </div>
        </div>
    );
}

export default HostelCard;