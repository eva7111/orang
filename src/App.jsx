import React, { useState, useReducer, useEffect, useRef } from 'react';
import { 
  Plus, 
  Trash2, 
  Camera, 
  Link as LinkIcon, 
  Clipboard, 
  RotateCcw, 
  Check, 
  X, 
  Utensils, 
  BookOpen, 
  ShoppingCart as ShoppingCartIcon, 
  PlusCircle, 
  MinusCircle, 
  Info,
  Calendar,
  Layers,
  Lock,
  LogOut
} from 'lucide-react';

// 초기 에셋 이미지 임포트
import doenjangImage from './assets/doenjang_jjigae.png';
import saladImage from './assets/chicken_salad.png';
import steakImage from './assets/beef_steak.png';

// 마스터 패스코드 정의 (자유롭게 변경 가능)
const MASTER_PASSCODE = '2524';

// 초기 샘플 데이터 정의
const INITIAL_MENUS = [
  {
    id: 'sample-1',
    name: '칼칼한 된장찌개',
    category: '점심',
    imageUrl: doenjangImage,
    ingredients: [
      { name: '두부', amount: 1, unit: '모' },
      { name: '된장', amount: 2, unit: '큰술' },
      { name: '애호박', amount: 0.5, unit: '개' },
      { name: '대파', amount: 1, unit: '대' }
    ],
    memo: '저나트륨 된장을 사용하고 청양고추를 송송 썰어 넣으면 더욱 칼칼하고 건강한 찌개가 됩니다.'
  },
  {
    id: 'sample-2',
    name: '닭가슴살 아보카도 샐러드',
    category: '아침',
    imageUrl: saladImage,
    ingredients: [
      { name: '닭가슴살', amount: 150, unit: 'g' },
      { name: '아보카도', amount: 0.5, unit: '개' },
      { name: '양상추', amount: 100, unit: 'g' },
      { name: '방울토마토', amount: 5, unit: '개' },
      { name: '발사믹 드레싱', amount: 2, unit: '큰술' }
    ],
    memo: '닭가슴살은 소금, 후추로 밑간하여 에어프라이어 180도에서 15분간 조리합니다.'
  },
  {
    id: 'sample-3',
    name: '부드러운 소고기 찹스테이크',
    category: '저녁',
    imageUrl: steakImage,
    ingredients: [
      { name: '소고기 등심', amount: 200, unit: 'g' },
      { name: '파프리카', amount: 0.5, unit: '개' },
      { name: '양파', amount: 0.5, unit: '개' },
      { name: '양송이버섯', amount: 3, unit: '개' },
      { name: '스테이크 소스', amount: 3, unit: '큰술' }
    ],
    memo: '소고기는 큐브 모양으로 썰어 센 불에서 빠르게 볶아야 육즙이 빠져나가지 않고 부드럽습니다.'
  }
];

// 로컬스토리지 키 설정
const LOCAL_STORAGE_KEY = 'antigravity_meal_menus';
const CART_SELECTIONS_KEY = 'antigravity_cart_selections';
const CART_PURCHASED_KEY = 'antigravity_cart_purchased';

// useReducer 상태 관리 함수
function menuReducer(state, action) {
  switch (action.type) {
    case 'INIT_MENUS':
      return action.payload;
    case 'ADD_MENU':
      const addedState = [action.payload, ...state];
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(addedState));
      return addedState;
    case 'DELETE_MENU':
      const filteredState = state.filter(menu => menu.id !== action.payload);
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(filteredState));
      return filteredState;
    default:
      return state;
  }
}

// 캔버스 기반 이미지 압축 함수 (용량 최적화하여 LocalStorage 제한 초과 방지)
const compressImage = (base64Str, callback) => {
  const img = new Image();
  img.src = base64Str;
  img.onload = () => {
    const canvas = document.createElement('canvas');
    const MAX_WIDTH = 400;
    const MAX_HEIGHT = 400;
    let width = img.width;
    let height = img.height;

    if (width > height) {
      if (width > MAX_WIDTH) {
        height = Math.round((height * MAX_WIDTH) / width);
        width = MAX_WIDTH;
      }
    } else {
      if (height > MAX_HEIGHT) {
        width = Math.round((width * MAX_HEIGHT) / height);
        height = MAX_HEIGHT;
      }
    }

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);
    const compressed = canvas.toDataURL('image/jpeg', 0.7);
    callback(compressed);
  };
  img.onerror = () => {
    // 로딩에 실패한 경우 원본 문자열 전달
    callback(base64Str);
  };
};

export default function App() {
  // 상태 관리 선언
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return sessionStorage.getItem('freshmeal_auth') === 'true';
  });
  const [menus, dispatch] = useReducer(menuReducer, []);
  const [activeTab, setActiveTab] = useState('list'); // 기본 탭: 메뉴 목록
  
  // 장바구니 관련 상태 (체크된 메뉴 ID 집합 및 구매 완료 처리된 재료 키 집합)
  const [selectedMenuIds, setSelectedMenuIds] = useState([]);
  const [purchasedIngredients, setPurchasedIngredients] = useState([]);
  
  // 모달 및 토스트 메시지 상태
  const [selectedMenuForModal, setSelectedMenuForModal] = useState(null);
  const [toast, setToast] = useState({ message: '', type: '', visible: false });

  // 로딩 최초 진입 시 로컬스토리지에서 데이터 로드
  useEffect(() => {
    const savedMenus = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (savedMenus) {
      try {
        dispatch({ type: 'INIT_MENUS', payload: JSON.parse(savedMenus) });
      } catch (e) {
        dispatch({ type: 'INIT_MENUS', payload: INITIAL_MENUS });
      }
    } else {
      // 로컬스토리지에 저장된 메뉴가 없으면 초기 샘플 데이터를 주입 및 저장
      dispatch({ type: 'INIT_MENUS', payload: INITIAL_MENUS });
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(INITIAL_MENUS));
    }

    // 장바구니 보존 데이터 로드
    const savedCartSelections = localStorage.getItem(CART_SELECTIONS_KEY);
    if (savedCartSelections) {
      try {
        setSelectedMenuIds(JSON.parse(savedCartSelections));
      } catch (e) {}
    }

    const savedCartPurchased = localStorage.getItem(CART_PURCHASED_KEY);
    if (savedCartPurchased) {
      try {
        setPurchasedIngredients(JSON.parse(savedCartPurchased));
      } catch (e) {}
    }
  }, []);

  // 장바구니 선택 상태 변화 시 로컬스토리지 동기화
  useEffect(() => {
    localStorage.setItem(CART_SELECTIONS_KEY, JSON.stringify(selectedMenuIds));
  }, [selectedMenuIds]);

  useEffect(() => {
    localStorage.setItem(CART_PURCHASED_KEY, JSON.stringify(purchasedIngredients));
  }, [purchasedIngredients]);

  // 토스트 메시지 함수
  const showToast = (message, type = 'success') => {
    setToast({ message, type, visible: true });
  };

  // 일정 시간 후 토스트 자동 소멸
  useEffect(() => {
    if (toast.visible) {
      const timer = setTimeout(() => {
        setToast(prev => ({ ...prev, visible: false }));
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, [toast.visible]);

  // 메뉴 삭제 시 장바구니 선택 상태에서도 같이 삭제 처리
  const handleDeleteMenu = (id, name) => {
    dispatch({ type: 'DELETE_MENU', payload: id });
    setSelectedMenuIds(prev => prev.filter(menuId => menuId !== id));
    showToast(`"${name}" 메뉴가 삭제되었습니다.`, 'error');
  };

  // 로그아웃 처리
  const handleLogout = () => {
    setIsAuthenticated(false);
    sessionStorage.removeItem('freshmeal_auth');
    showToast('로그아웃 되었습니다.', 'info');
  };

  // 장바구니 메뉴 선택 토글
  const handleToggleMenuSelection = (id) => {
    setSelectedMenuIds(prev => 
      prev.includes(id) ? prev.filter(menuId => menuId !== id) : [...prev, id]
    );
  };

  // 모든 식재료 목록 합산 연산
  const getAggregatedIngredients = () => {
    const selectedMenus = menus.filter(menu => selectedMenuIds.includes(menu.id));
    const aggregation = {};

    selectedMenus.forEach(menu => {
      menu.ingredients.forEach(ing => {
        if (!ing.name || ing.name.trim() === '') return;
        
        const cleanedName = ing.name.trim();
        const cleanedUnit = (ing.unit || '').trim();
        const key = `${cleanedName}_${cleanedUnit}`;
        const amountNum = parseFloat(ing.amount) || 0;

        if (aggregation[key]) {
          aggregation[key].amount += amountNum;
        } else {
          aggregation[key] = {
            name: cleanedName,
            amount: amountNum,
            unit: cleanedUnit,
            key: key
          };
        }
      });
    });

    return Object.values(aggregation);
  };

  const aggregatedList = getAggregatedIngredients();

  // 재료 구매 완료 여부 토글
  const handleTogglePurchase = (key) => {
    setPurchasedIngredients(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  // 장바구니 전체 리셋
  const handleResetCart = () => {
    setSelectedMenuIds([]);
    setPurchasedIngredients([]);
    showToast('장바구니 목록과 선택 메뉴가 초기화되었습니다.', 'info');
  };

  // 장바구니 목록 텍스트 클립보드 복사
  const handleCopyCartToClipboard = () => {
    if (aggregatedList.length === 0) {
      showToast('장바구니가 비어 있어 복사할 수 없습니다.', 'error');
      return;
    }

    const titleText = `📋 [식단 관리 앱 장바구니 재료 구매 목록]\n\n`;
    const bodyText = aggregatedList.map(item => {
      const isDone = purchasedIngredients.includes(item.key) ? '[구매완료] ' : '[미구매] ';
      return `${isDone}- ${item.name}: ${item.amount} ${item.unit}`;
    }).join('\n');

    const totalText = titleText + bodyText + `\n\nGenerated on ${new Date().toLocaleDateString('ko-KR')}`;

    navigator.clipboard.writeText(totalText)
      .then(() => {
        showToast('장바구니 텍스트가 클립보드에 복사되었습니다!', 'success');
      })
      .catch(() => {
        showToast('복사에 실패했습니다. 권한을 확인해주세요.', 'error');
      });
  };

  if (!isAuthenticated) {
    return (
      <div className="relative">
        <LoginScreen 
          onLoginSuccess={() => {
            setIsAuthenticated(true);
            sessionStorage.setItem('freshmeal_auth', 'true');
          }}
          showToast={showToast}
        />
        {/* 토스트 메시지 팝업 (로그인 오류 대응용) */}
        <div className={`absolute top-6 left-1/2 -translate-x-1/2 z-50 transition-all duration-300 w-[90%] max-w-[440px] pointer-events-none transform ${toast.visible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 -translate-y-4 scale-95'}`}>
          <div className={`px-4 py-3 rounded-2xl shadow-lg border text-sm font-medium flex items-center space-x-2 transition-all duration-300 ${
            toast.type === 'error' 
              ? 'bg-rose-50 border-rose-200 text-rose-800' 
              : toast.type === 'info' 
                ? 'bg-amber-50 border-amber-200 text-amber-800' 
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}>
            <div className={`p-1 rounded-full ${toast.type === 'error' ? 'bg-rose-100' : toast.type === 'info' ? 'bg-amber-100' : 'bg-emerald-100'}`}>
              <Info className="w-4 h-4" />
            </div>
            <span className="flex-1">{toast.message}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-slate-100 flex items-center justify-center p-0 sm:p-6 transition-all duration-300">
      
      {/* 폰 프레임 시뮬레이터 (Mobile-first, max-width: 480px) */}
      <div className="w-full max-w-[480px] h-screen sm:h-[850px] sm:max-h-[900px] bg-white shadow-2xl sm:rounded-3xl flex flex-col overflow-hidden border border-slate-100 relative">
        
        {/* 앱 상단 헤더 */}
        <header className="bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-4 text-white flex items-center justify-between shadow-md">
          <div className="flex items-center space-x-2">
            <div className="bg-white/10 p-2 rounded-xl backdrop-blur-md">
              <Utensils className="w-5 h-5 text-emerald-100" />
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-wide leading-none">FreshMeal</h1>
              <p className="text-[10px] text-emerald-100 mt-1">Smart Diet & Shopping</p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-2 bg-emerald-700/40 px-3 py-1 rounded-full text-xs font-semibold backdrop-blur-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-ping"></span>
              <span>메뉴 {menus.length}개</span>
            </div>
            <button 
              onClick={handleLogout}
              className="bg-white/10 hover:bg-white/20 p-2 rounded-xl backdrop-blur-md transition-all text-white cursor-pointer flex items-center justify-center"
              title="로그아웃"
            >
              <LogOut className="w-4.5 h-4.5 text-emerald-100" />
            </button>
          </div>
        </header>

        {/* 탭 별 메인 콘텐츠 영역 (Scrollable) */}
        <main className="flex-1 overflow-y-auto no-scrollbar pb-24 bg-slate-50/50">
          
          {/* 토스트 메시지 팝업 */}
          <div className={`absolute top-18 left-1/2 -translate-x-1/2 z-50 transition-all duration-300 w-[90%] pointer-events-none transform ${toast.visible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 -translate-y-4 scale-95'}`}>
            <div className={`px-4 py-3 rounded-2xl shadow-lg border text-sm font-medium flex items-center space-x-2 transition-all duration-300 ${
              toast.type === 'error' 
                ? 'bg-rose-50 border-rose-200 text-rose-800' 
                : toast.type === 'info' 
                  ? 'bg-amber-50 border-amber-200 text-amber-800' 
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}>
              <div className={`p-1 rounded-full ${toast.type === 'error' ? 'bg-rose-100' : toast.type === 'info' ? 'bg-amber-100' : 'bg-emerald-100'}`}>
                <Info className="w-4 h-4" />
              </div>
              <span className="flex-1">{toast.message}</span>
            </div>
          </div>

          {/* 탭 라우팅 */}
          {activeTab === 'register' && (
            <MenuRegister 
              onAddMenu={(newMenu) => {
                dispatch({ type: 'ADD_MENU', payload: newMenu });
                showToast(`"${newMenu.name}" 메뉴가 등록되었습니다!`, 'success');
                setActiveTab('list'); // 등록 성공 후 목록 탭으로 이동
              }} 
              showToast={showToast}
            />
          )}

          {activeTab === 'list' && (
            <MenuList 
              menus={menus}
              selectedMenuIds={selectedMenuIds}
              onToggleMenuSelection={handleToggleMenuSelection}
              onDeleteMenu={handleDeleteMenu}
              onOpenDetail={setSelectedMenuForModal}
            />
          )}

          {activeTab === 'cart' && (
            <ShoppingCart 
              aggregatedList={aggregatedList}
              purchasedIngredients={purchasedIngredients}
              onTogglePurchase={handleTogglePurchase}
              onResetCart={handleResetCart}
              onCopyCart={handleCopyCartToClipboard}
              selectedMenuCount={selectedMenuIds.length}
            />
          )}
        </main>

        {/* 탭 내비게이션 바 */}
        <nav className="absolute bottom-0 left-0 right-0 bg-white/80 backdrop-blur-md border-t border-slate-100 py-2.5 px-4 flex justify-around items-center z-40 shadow-[0_-5px_15px_rgba(0,0,0,0.03)] sm:rounded-b-3xl">
          <TabButton 
            active={activeTab === 'register'} 
            onClick={() => setActiveTab('register')}
            icon={<PlusCircle className="w-5.5 h-5.5" />}
            label="메뉴 등록"
          />
          <TabButton 
            active={activeTab === 'list'} 
            onClick={() => setActiveTab('list')}
            icon={<BookOpen className="w-5.5 h-5.5" />}
            label="메뉴 목록"
          />
          <TabButton 
            active={activeTab === 'cart'} 
            onClick={() => setActiveTab('cart')}
            icon={
              <div className="relative">
                <ShoppingCartIcon className="w-5.5 h-5.5" />
                {selectedMenuIds.length > 0 && (
                  <span className="absolute -top-1.5 -right-2 bg-emerald-500 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold animate-pulse">
                    {selectedMenuIds.length}
                  </span>
                )}
              </div>
            }
            label="장바구니"
          />
        </nav>

        {/* 상세 보기 모달 */}
        {selectedMenuForModal && (
          <MenuDetailModal 
            menu={selectedMenuForModal} 
            onClose={() => setSelectedMenuForModal(null)} 
          />
        )}

      </div>
    </div>
  );
}

// 탭 버튼 컴포넌트
function TabButton({ active, onClick, icon, label }) {
  return (
    <button 
      onClick={onClick}
      className={`flex flex-col items-center justify-center py-1 px-4 rounded-2xl transition-all duration-300 ${
        active 
          ? 'text-emerald-600 font-semibold transform scale-105' 
          : 'text-slate-400 hover:text-slate-600'
      }`}
    >
      <div className={`p-1.5 rounded-xl transition-all duration-300 ${active ? 'bg-emerald-50 text-emerald-600' : 'bg-transparent'}`}>
        {icon}
      </div>
      <span className="text-[11px] mt-1 tracking-tight">{label}</span>
    </button>
  );
}

/* =========================================================================
   1. 식사 메뉴 등록 컴포넌트 (MenuRegister)
   ========================================================================= */
function MenuRegister({ onAddMenu, showToast }) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('점심');
  
  // 이미지 방식 지정 ('upload' 또는 'url')
  const [imageType, setImageType] = useState('upload');
  const [imageUrl, setImageUrl] = useState('');
  const [imagePreview, setImagePreview] = useState(null);
  
  // 재료 폼 상태 (기본 1개 추가 상태로 시작)
  const [ingredients, setIngredients] = useState([
    { name: '', amount: '', unit: 'g' }
  ]);
  const [memo, setMemo] = useState('');
  
  const fileInputRef = useRef(null);

  // 이미지 업로드 파일 선택 핸들러
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        // 이미지를 압축하여 로컬스토리지 오버헤드 방지
        compressImage(reader.result, (compressed) => {
          setImagePreview(compressed);
          setImageUrl(compressed);
        });
      };
      reader.readAsDataURL(file);
    }
  };

  // 이미지 입력 필드 초기화
  const clearImage = () => {
    setImageUrl('');
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // 재료 목록 입력값 변경 핸들러
  const handleIngredientChange = (index, field, value) => {
    const updated = [...ingredients];
    updated[index][field] = value;
    setIngredients(updated);
  };

  // 새 재료 입력 폼 추가
  const addIngredientRow = () => {
    setIngredients(prev => [...prev, { name: '', amount: '', unit: 'g' }]);
  };

  // 재료 입력 폼 삭제
  const removeIngredientRow = (index) => {
    if (ingredients.length === 1) {
      showToast('최소 1개 이상의 재료가 필요합니다.', 'error');
      return;
    }
    setIngredients(prev => prev.filter((_, idx) => idx !== index));
  };

  // 폼 등록 처리
  const handleSubmit = (e) => {
    e.preventDefault();

    // 1. 유효성 검사 - 메뉴 이름 검증
    if (!name.trim()) {
      showToast('메뉴 이름을 입력해주세요.', 'error');
      return;
    }

    // 2. 유효성 검사 - 재료 입력 여부 및 1개 이상 검증
    const validIngredients = ingredients.filter(ing => 
      ing.name.trim() !== '' && ing.amount.trim() !== ''
    );

    if (validIngredients.length === 0) {
      showToast('최소 1개 이상의 재료 정보(이름, 수량)를 입력해주세요.', 'error');
      return;
    }

    // 3. 최종 객체 조립 및 부모 함수 호출
    const newMenu = {
      id: `menu-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      name: name.trim(),
      category,
      imageUrl: imageUrl.trim() || 'https://images.unsplash.com/photo-1498837167922-ddd27525d352?q=80&w=300&auto=format&fit=crop', // 기본 에셋 대체 폴백
      ingredients: validIngredients.map(ing => ({
        name: ing.name.trim(),
        amount: parseFloat(ing.amount) || 0,
        unit: ing.unit.trim()
      })),
      memo: memo.trim()
    };

    onAddMenu(newMenu);

    // 4. 폼 초기화
    setName('');
    setCategory('점심');
    clearImage();
    setIngredients([{ name: '', amount: '', unit: 'g' }]);
    setMemo('');
  };

  return (
    <div className="p-6">
      <h2 className="text-xl font-bold text-slate-800 flex items-center space-x-2">
        <Plus className="w-5 h-5 text-emerald-600" />
        <span>새로운 식단 메뉴 등록</span>
      </h2>
      <p className="text-xs text-slate-500 mt-1">건강한 홈쿡 메뉴의 레시피와 재료 정보를 기록합니다.</p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-5">
        
        {/* 식사 구분 카테고리 */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">식사 구분</label>
          <div className="grid grid-cols-4 gap-2">
            {['아침', '점심', '저녁', '간식'].map((cat) => (
              <button
                type="button"
                key={cat}
                onClick={() => setCategory(cat)}
                className={`py-2 px-1 rounded-xl text-xs font-semibold border transition-all duration-200 ${
                  category === cat
                    ? 'bg-emerald-500 border-emerald-500 text-white shadow-sm'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* 메뉴 이름 */}
        <div>
          <label htmlFor="menu-name" className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">메뉴 이름 *</label>
          <input
            id="menu-name"
            type="text"
            placeholder="예: 백종원 소고기 무국"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 bg-white text-sm text-slate-800 transition-all placeholder-slate-400"
          />
        </div>

        {/* 이미지 방식 선택 및 입력 */}
        <div>
          <div className="flex justify-between items-center mb-2">
            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">메뉴 이미지</label>
            <div className="flex space-x-2 bg-slate-100 p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => { setImageType('upload'); clearImage(); }}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-all ${imageType === 'upload' ? 'bg-white text-slate-700 shadow-xs' : 'text-slate-400'}`}
              >
                업로드
              </button>
              <button
                type="button"
                onClick={() => { setImageType('url'); clearImage(); }}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-all ${imageType === 'url' ? 'bg-white text-slate-700 shadow-xs' : 'text-slate-400'}`}
              >
                URL 입력
              </button>
            </div>
          </div>

          {imageType === 'upload' ? (
            <div className="flex items-center space-x-4">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center space-x-2 border-2 border-dashed border-slate-200 hover:border-emerald-500 bg-slate-50/50 hover:bg-emerald-50/20 text-slate-500 hover:text-emerald-600 w-32 h-20 rounded-2xl transition-all"
              >
                <div className="flex flex-col items-center justify-center">
                  <Camera className="w-5 h-5 mb-1" />
                  <span className="text-[10px] font-medium">사진 선택</span>
                </div>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              {imagePreview && (
                <div className="relative w-20 h-20 rounded-2xl overflow-hidden shadow-md group">
                  <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={clearImage}
                    className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="w-5 h-5 text-white" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <div className="relative flex-1">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 pointer-events-none">
                    <LinkIcon className="w-3.5 h-3.5" />
                  </span>
                  <input
                    type="url"
                    placeholder="https://example.com/food.jpg"
                    value={imageUrl}
                    onChange={(e) => {
                      setImageUrl(e.target.value);
                      setImagePreview(e.target.value);
                    }}
                    className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 bg-white text-sm text-slate-800 transition-all placeholder-slate-400"
                  />
                </div>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={clearImage}
                    className="p-2.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-500 transition-all"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              {imagePreview && (
                <div className="relative w-full h-32 rounded-2xl overflow-hidden shadow-md">
                  <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" onError={(e) => { e.target.src = 'https://images.unsplash.com/photo-1498837167922-ddd27525d352?q=80&w=300&auto=format&fit=crop'; }} />
                </div>
              )}
            </div>
          )}
        </div>

        {/* 식재료 구성 입력 폼 (동적 추가/삭제) */}
        <div>
          <div className="flex justify-between items-center mb-2">
            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">식재료 목록 *</label>
            <button
              type="button"
              onClick={addIngredientRow}
              className="text-xs text-emerald-600 hover:text-emerald-700 font-semibold flex items-center space-x-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>재료 추가</span>
            </button>
          </div>

          <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1 no-scrollbar">
            {ingredients.map((ing, index) => (
              <div key={index} className="flex items-center space-x-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100 animate-fadeIn">
                <input
                  type="text"
                  placeholder="재료명"
                  value={ing.name}
                  onChange={(e) => handleIngredientChange(index, 'name', e.target.value)}
                  className="flex-1 min-w-[70px] bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="number"
                  step="any"
                  placeholder="수량"
                  value={ing.amount}
                  onChange={(e) => handleIngredientChange(index, 'amount', e.target.value)}
                  className="w-16 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="text"
                  placeholder="단위 (g, 모..)"
                  value={ing.unit}
                  onChange={(e) => handleIngredientChange(index, 'unit', e.target.value)}
                  className="w-16 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => removeIngredientRow(index)}
                  className="text-slate-400 hover:text-rose-500 p-1.5 transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* 한줄 메모 */}
        <div>
          <label htmlFor="memo" className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">요리 메모 (선택)</label>
          <textarea
            id="memo"
            rows="2"
            placeholder="팁이나 유의할 점을 적어주세요. (예: 마늘 많이)"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 bg-white text-sm text-slate-800 transition-all placeholder-slate-400 resize-none"
          ></textarea>
        </div>

        {/* 등록 버튼 */}
        <button
          type="submit"
          className="w-full py-3 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-2xl text-sm font-bold shadow-md hover:from-emerald-600 hover:to-teal-700 transition-all duration-300"
        >
          식단 메뉴 등록하기
        </button>

      </form>
    </div>
  );
}

/* =========================================================================
   2. 식사 메뉴 목록 조회 컴포넌트 (MenuList)
   ========================================================================= */
function MenuList({ menus, selectedMenuIds, onToggleMenuSelection, onDeleteMenu, onOpenDetail }) {
  const [filter, setFilter] = useState('전체');

  // 카테고리 필터링
  const filteredMenus = menus.filter(menu => {
    if (filter === '전체') return true;
    return menu.category === filter;
  });

  return (
    <div className="p-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center space-x-2">
            <Layers className="w-5 h-5 text-emerald-600" />
            <span>오늘의 식단 리스트</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">등록된 메뉴에서 장바구니에 담을 메뉴를 고르세요.</p>
        </div>
      </div>

      {/* 카테고리 가로 스크롤 필터 칩 */}
      <div className="flex space-x-2 mt-5 overflow-x-auto no-scrollbar py-1">
        {['전체', '아침', '점심', '저녁', '간식'].map((cat) => (
          <button
            type="button"
            key={cat}
            onClick={() => setFilter(cat)}
            className={`py-1.5 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 ${
              filter === cat
                ? 'bg-emerald-100 text-emerald-700 font-bold border border-emerald-200 shadow-xs'
                : 'bg-white text-slate-500 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* 메뉴 카드 목록 그리드 */}
      {filteredMenus.length === 0 ? (
        <div className="mt-12 flex flex-col items-center justify-center p-8 bg-slate-50 rounded-2xl border border-slate-200 border-dashed">
          <Utensils className="w-8 h-8 text-slate-300 mb-2" />
          <p className="text-sm font-medium text-slate-500">카테고리에 메뉴가 없습니다.</p>
          <p className="text-xs text-slate-400 mt-1">새로운 식단을 등록해 가이드라인을 채워보세요!</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 mt-6">
          {filteredMenus.map((menu) => {
            const isSelected = selectedMenuIds.includes(menu.id);
            return (
              <div 
                key={menu.id}
                className={`relative group bg-white rounded-2xl overflow-hidden shadow-md hover:shadow-lg transition-all duration-300 border flex flex-col justify-between ${
                  isSelected 
                    ? 'border-emerald-500 ring-2 ring-emerald-500/10' 
                    : 'border-slate-100'
                }`}
              >
                
                {/* 상단 이미지 영역 */}
                <div className="relative h-28 w-full bg-slate-100 overflow-hidden cursor-pointer" onClick={() => onOpenDetail(menu)}>
                  <img 
                    src={menu.imageUrl} 
                    alt={menu.name} 
                    className="w-full h-full object-cover group-hover:scale-105 transition-all duration-500" 
                    onError={(e) => { e.target.src = 'https://images.unsplash.com/photo-1498837167922-ddd27525d352?q=80&w=300&auto=format&fit=crop'; }}
                  />
                  
                  {/* 카테고리 뱃지 */}
                  <span className={`absolute top-2 left-2 px-2 py-0.5 rounded-lg text-[9px] font-bold text-white shadow-xs ${
                    menu.category === '아침' 
                      ? 'bg-amber-500' 
                      : menu.category === '점심' 
                        ? 'bg-emerald-500' 
                        : menu.category === '저녁' 
                          ? 'bg-indigo-500' 
                          : 'bg-rose-500'
                  }`}>
                    {menu.category}
                  </span>
                </div>

                {/* 선택용 탑 체크박스 */}
                <button
                  type="button"
                  onClick={() => onToggleMenuSelection(menu.id)}
                  className="absolute top-2 right-2 z-10 w-6 h-6 rounded-full flex items-center justify-center shadow-md bg-white border border-slate-200 transition-all"
                >
                  <div className={`w-4 h-4 rounded-full flex items-center justify-center transition-all ${
                    isSelected ? 'bg-emerald-500 border-emerald-500 text-white' : 'border border-slate-300 bg-white'
                  }`}>
                    {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </button>

                {/* 텍스트 내용 */}
                <div className="p-3.5 flex-1 flex flex-col justify-between">
                  <div className="cursor-pointer" onClick={() => onOpenDetail(menu)}>
                    <h3 className="font-bold text-slate-800 text-sm line-clamp-1 leading-snug">
                      {menu.name}
                    </h3>
                    <p className="text-[10px] text-emerald-600 font-semibold mt-1">
                      재료 {menu.ingredients.length}개
                    </p>
                  </div>
                  
                  {/* 하단 제어부 */}
                  <div className="flex items-center justify-between mt-3.5 pt-2.5 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => onOpenDetail(menu)}
                      className="text-[10px] font-bold text-slate-500 hover:text-slate-700 flex items-center"
                    >
                      상세 보기
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMenu(menu.id, menu.name)}
                      className="text-slate-400 hover:text-rose-500 p-1 rounded transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* =========================================================================
   3. 장바구니 컴포넌트 (ShoppingCart)
   ========================================================================= */
function ShoppingCart({ aggregatedList, purchasedIngredients, onTogglePurchase, onResetCart, onCopyCart, selectedMenuCount }) {
  return (
    <div className="p-6">
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center space-x-2">
            <ShoppingCartIcon className="w-5.5 h-5.5 text-emerald-600" />
            <span>식재료 구매 리스트</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            선택된 {selectedMenuCount}개 메뉴의 재료 합산 목록입니다.
          </p>
        </div>
      </div>

      {aggregatedList.length === 0 ? (
        <div className="mt-12 flex flex-col items-center justify-center p-8 bg-slate-50 rounded-2xl border border-slate-200 border-dashed">
          <ShoppingCartIcon className="w-8 h-8 text-slate-300 mb-2" />
          <p className="text-sm font-medium text-slate-500">장바구니가 비어 있습니다.</p>
          <p className="text-xs text-slate-400 mt-1">메뉴 목록 탭에서 원하는 요리를 체크해 주세요.</p>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          
          {/* 상단 액션 바 */}
          <div className="flex space-x-2 justify-end">
            <button
              onClick={onCopyCart}
              className="flex items-center space-x-1 text-xs font-semibold bg-emerald-500 hover:bg-emerald-600 text-white py-2 px-3.5 rounded-xl shadow-xs transition-all duration-200 cursor-pointer"
            >
              <Clipboard className="w-3.5 h-3.5" />
              <span>텍스트 복사</span>
            </button>
            <button
              onClick={onResetCart}
              className="flex items-center space-x-1 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 py-2 px-3.5 rounded-xl shadow-xs transition-all duration-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>초기화</span>
            </button>
          </div>

          {/* 재료 리스트 보드 */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="bg-slate-50 px-4 py-3 border-b border-slate-100 flex justify-between text-xs font-semibold text-slate-500">
              <span>식재료</span>
              <span>수량</span>
            </div>
            
            <div className="divide-y divide-slate-100">
              {aggregatedList.map((item) => {
                const isPurchased = purchasedIngredients.includes(item.key);
                return (
                  <div
                    key={item.key}
                    onClick={() => onTogglePurchase(item.key)}
                    className={`flex items-center justify-between px-4 py-3.5 transition-all duration-200 cursor-pointer hover:bg-slate-50/50 ${
                      isPurchased ? 'bg-slate-50/40 text-slate-400' : 'text-slate-700'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <div className={`w-5.5 h-5.5 rounded-lg border flex items-center justify-center transition-all ${
                        isPurchased 
                          ? 'bg-emerald-500 border-emerald-500 text-white' 
                          : 'border-slate-300 bg-white group-hover:border-emerald-500'
                      }`}>
                        {isPurchased && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                      <span className={`text-sm font-semibold transition-all ${isPurchased ? 'line-through' : ''}`}>
                        {item.name}
                      </span>
                    </div>

                    <div className="flex items-center text-sm font-bold">
                      <span className={`${isPurchased ? 'line-through' : 'text-slate-800'}`}>
                        {item.amount}
                      </span>
                      <span className="text-slate-400 text-xs ml-1 font-medium">
                        {item.unit}
                      </span>
                    </div>

                  </div>
                );
              })}
            </div>
          </div>

          {/* 장바구니 통계 정보 가이드 */}
          <div className="p-4 bg-emerald-50/40 rounded-2xl border border-emerald-100 flex items-start space-x-3">
            <Info className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div className="text-xs text-emerald-800 leading-relaxed">
              <span className="font-bold">FreshMeal 쇼핑 가이드:</span> 동일 재료는 요리별 단위가 같을 경우 수량이 자동으로 합산되어 표시됩니다. 단품 쇼핑백에서 구매 상태를 체크해 장보기를 간소화해 보세요.
            </div>
          </div>

        </div>
      )}
    </div>
  );
}

/* =========================================================================
   4. 상세 모달 팝업 컴포넌트 (MenuDetailModal)
   ========================================================================= */
function MenuDetailModal({ menu, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
      {/* 바깥 배경 클릭 시 모달 닫기 */}
      <div className="absolute inset-0 cursor-pointer" onClick={onClose}></div>
      
      {/* 모달 박스 */}
      <div className="relative w-full max-w-[440px] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden z-10 flex flex-col max-h-[85vh] sm:max-h-[80vh] border border-slate-100 animate-slideUp">
        
        {/* 모달 닫기 x 버튼 */}
        <button
          onClick={onClose}
          className="absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center backdrop-blur-sm transition-all"
        >
          <X className="w-4 h-4" />
        </button>

        {/* 상단 비주얼 이미지 영역 */}
        <div className="relative h-48 w-full bg-slate-100">
          <img 
            src={menu.imageUrl} 
            alt={menu.name} 
            className="w-full h-full object-cover"
            onError={(e) => { e.target.src = 'https://images.unsplash.com/photo-1498837167922-ddd27525d352?q=80&w=300&auto=format&fit=crop'; }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent"></div>
          
          <div className="absolute bottom-4 left-5 text-white">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500 text-white mb-2 inline-block">
              {menu.category}
            </span>
            <h3 className="text-lg font-bold tracking-tight mt-1">{menu.name}</h3>
          </div>
        </div>

        {/* 모달 스크롤 콘텐츠 */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-6 space-y-5">
          
          {/* 필요 식재료 카드 목록 */}
          <div>
            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2.5">필요 식재료</h4>
            <div className="grid grid-cols-2 gap-2">
              {menu.ingredients.map((ing, idx) => (
                <div key={idx} className="bg-slate-50 rounded-xl px-3 py-2 border border-slate-100 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">{ing.name}</span>
                  <span className="font-bold text-emerald-600 bg-white px-1.5 py-0.5 rounded-md border border-slate-100">
                    {ing.amount} {ing.unit}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 메모 섹션 */}
          {menu.memo && (
            <div className="p-4 bg-emerald-50/20 rounded-2xl border border-emerald-100">
              <h4 className="text-xs font-semibold text-emerald-800 uppercase tracking-wider mb-1 flex items-center space-x-1.5">
                <Info className="w-3.5 h-3.5" />
                <span>레시피 & 조리 메모</span>
              </h4>
              <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line font-medium mt-2">
                {menu.memo}
              </p>
            </div>
          )}
        </div>

        {/* 모달 하단 닫기 제어 */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex space-x-2">
          <button
            onClick={onClose}
            className="w-full py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-xl text-xs transition-all"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   5. 로그인 화면 컴포넌트 (LoginScreen)
   ========================================================================= */
function LoginScreen({ onLoginSuccess, showToast }) {
  const [passcode, setPasscode] = useState('');
  const [isShaking, setIsShaking] = useState(false);

  const handleKeyPress = (num) => {
    if (passcode.length < 4) {
      const newVal = passcode + num;
      setPasscode(newVal);
      if (newVal.length === 4) {
        verifyPasscode(newVal);
      }
    }
  };

  const handleBackspace = () => {
    setPasscode(prev => prev.slice(0, -1));
  };

  const verifyPasscode = (val) => {
    if (val === MASTER_PASSCODE) {
      showToast('로그인에 성공했습니다!', 'success');
      onLoginSuccess();
    } else {
      setIsShaking(true);
      showToast('패스코드가 일치하지 않습니다.', 'error');
      setTimeout(() => {
        setIsShaking(false);
        setPasscode('');
      }, 400);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-slate-100 flex items-center justify-center p-0 sm:p-6">
      <div className="w-full max-w-[480px] h-screen sm:h-[850px] sm:max-h-[900px] bg-white shadow-2xl sm:rounded-3xl flex flex-col justify-center items-center px-8 relative overflow-hidden border border-slate-100 animate-fadeIn">
        
        {/* 상단 장식 구체 */}
        <div className="absolute -top-24 -left-24 w-56 h-56 rounded-full bg-emerald-500/10 blur-xl"></div>
        <div className="absolute -bottom-24 -right-24 w-56 h-56 rounded-full bg-teal-500/10 blur-xl"></div>

        <div className="w-full max-w-xs flex flex-col items-center z-10">
          {/* 자물쇠 아이콘 */}
          <div className="w-16 h-16 bg-emerald-100 rounded-3xl flex items-center justify-center text-emerald-600 mb-6 shadow-inner animate-pulse">
            <Lock className="w-8 h-8" />
          </div>

          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">FreshMeal 잠금 해제</h2>
          <p className="text-xs text-slate-400 mt-2 text-center leading-relaxed">
            식단 정보를 확인하려면 패스코드를 입력해 주세요.<br />
            (초기 비밀번호: <span className="font-semibold text-emerald-600">1234</span>)
          </p>

          {/* 패스코드 인디케이터 (흔들림 애니메이션 적용) */}
          <div className={`flex space-x-4 my-10 ${isShaking ? 'animate-shake' : ''}`}>
            {[0, 1, 2, 3].map((idx) => (
              <div 
                key={idx}
                className={`w-4.5 h-4.5 rounded-full border transition-all duration-150 ${
                  idx < passcode.length 
                    ? 'bg-emerald-500 border-emerald-500 scale-110 shadow-md shadow-emerald-500/20' 
                    : 'border-slate-300 bg-slate-100'
                }`}
              ></div>
            ))}
          </div>

          {/* 숫자 패드 */}
          <div className="grid grid-cols-3 gap-y-4 gap-x-6 w-full max-w-[260px] mt-2">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handleKeyPress(num.toString())}
                className="w-16 h-16 rounded-full bg-slate-50 hover:bg-emerald-50 active:bg-emerald-100 text-slate-700 hover:text-emerald-700 text-lg font-bold flex items-center justify-center transition-all shadow-xs border border-slate-100 cursor-pointer"
              >
                {num}
              </button>
            ))}
            <div className="w-16 h-16"></div> {/* 공백 */}
            <button
              type="button"
              onClick={() => handleKeyPress('0')}
              className="w-16 h-16 rounded-full bg-slate-50 hover:bg-emerald-50 active:bg-emerald-100 text-slate-700 hover:text-emerald-700 text-lg font-bold flex items-center justify-center transition-all shadow-xs border border-slate-100 cursor-pointer"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              className="w-16 h-16 rounded-full bg-slate-50 hover:bg-rose-50 active:bg-rose-100 text-slate-400 hover:text-rose-600 text-xs font-semibold flex items-center justify-center transition-all shadow-xs border border-slate-100 cursor-pointer"
            >
              지우기
            </button>
          </div>

          <div className="mt-8 text-[11px] text-slate-400 text-center font-medium">
            ※ 브라우저를 종료하기 전까지 로그인 세션이 유지됩니다.
          </div>
        </div>
      </div>
    </div>
  );
}
