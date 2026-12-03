import {
  memo,
  ReactNode,
  useState,
  ChangeEvent,
  FormEvent,
  forwardRef,
  CSSProperties,
} from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
} from 'framer-motion';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';

// ==================== Input Component ====================

const Input = memo(
  forwardRef(function Input(
    { className, type, size, ...props }: React.InputHTMLAttributes<HTMLInputElement>,
    ref: React.ForwardedRef<HTMLInputElement>
  ) {
    const radius = 120;
    const [visible, setVisible] = useState(false);

    const mouseX = useMotionValue(0);
    const mouseY = useMotionValue(0);

    function handleMouseMove({
      currentTarget,
      clientX,
      clientY,
    }: React.MouseEvent<HTMLDivElement>) {
      const { left, top } = currentTarget.getBoundingClientRect();
      mouseX.set(clientX - left);
      mouseY.set(clientY - top);
    }

    return (
      <motion.div
        style={{
          background: useMotionTemplate`
            radial-gradient(
              ${visible ? radius + 'px' : '0px'} circle at ${mouseX}px ${mouseY}px,
              rgba(29, 78, 216, 0.75),
              transparent 80%
            )
          `,
        }}
        onMouseMove={handleMouseMove}
        onMouseEnter={() => setVisible(true)}
        onMouseLeave={() => setVisible(false)}
        className="group/input rounded-xl p-[1.5px] transition duration-300 w-full min-w-0"
      >
        <input
          type={type}
          size={size ?? 1}
          className={cn(
            'flex h-11 w-full min-w-0 rounded-[10.5px] border border-slate-200 bg-slate-50/90 px-3.5 py-2 text-sm text-[#0F172A] transition duration-300 group-hover/input:border-blue-300 file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-slate-400 focus-visible:bg-white focus-visible:border-[#1D4ED8] focus-visible:ring-2 focus-visible:ring-blue-600/15 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 shadow-2xs',
            className
          )}
          ref={ref}
          {...props}
        />
      </motion.div>
    );
  })
);

Input.displayName = 'Input';

// ==================== BoxReveal Component ====================

type BoxRevealProps = {
  children: ReactNode;
  width?: string;
  boxColor?: string;
  duration?: number;
  overflow?: string;
  position?: string;
  className?: string;
};

const BoxReveal = memo(function BoxReveal({
  children,
  width = 'fit-content',
  boxColor,
  duration,
  overflow = 'hidden',
  position = 'relative',
  className,
}: BoxRevealProps) {
  return (
    <div
      style={{
        position: position as 'relative' | 'absolute' | 'fixed' | 'sticky' | 'static',
        width,
        maxWidth: '100%',
        overflow,
      }}
      className={className}
    >
      <motion.div
        initial={{ opacity: 1, y: 0 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration ?? 0.35, ease: 'easeOut' }}
      >
        {children}
      </motion.div>
      <motion.div
        initial={{ x: '-105%', opacity: 0.45 }}
        animate={{ x: '110%', opacity: 0 }}
        transition={{ duration: duration ?? 0.5, ease: 'easeInOut' }}
        style={{
          position: 'absolute',
          top: 2,
          bottom: 2,
          left: 0,
          right: 0,
          zIndex: 20,
          background: boxColor ?? '#3b82f6',
          borderRadius: 6,
          pointerEvents: 'none',
        }}
      />
    </div>
  );
});

// ==================== Ripple Component ====================

type RippleProps = {
  mainCircleSize?: number;
  mainCircleOpacity?: number;
  numCircles?: number;
  className?: string;
};

const Ripple = memo(function Ripple({
  mainCircleSize = 180,
  mainCircleOpacity = 0.24,
  numCircles = 7,
  className = '',
}: RippleProps) {
  return (
    <div
      className={cn(
        'pointer-events-none absolute inset-0 flex items-center justify-center select-none [mask-image:radial-gradient(circle,white_45%,transparent_80%)]',
        className
      )}
    >
      {Array.from({ length: numCircles }, (_, i) => {
        const size = mainCircleSize + i * 68;
        const opacity = Math.max(0.04, mainCircleOpacity - i * 0.028);
        const borderStyle = i === numCircles - 1 ? 'dashed' : 'solid';
        const borderOpacity = Math.min(0.45, 0.14 + (numCircles - i) * 0.03);

        return (
          <div
            key={i}
            className="animate-ripple absolute rounded-full border shadow-sm"
            style={
              {
                width: `${size}px`,
                height: `${size}px`,
                opacity,
                borderStyle,
                borderWidth: '1px',
                borderColor: `rgba(96, 165, 250, ${borderOpacity})`,
                backgroundColor: 'rgba(59, 130, 246, 0.06)',
                top: '50%',
                left: '50%',
                '--i': i,
                '--duration': '3.5s',
              } as CSSProperties
            }
          />
        );
      })}
    </div>
  );
});

// ==================== OrbitingCircles Component ====================

type OrbitingCirclesProps = {
  className?: string;
  children: ReactNode;
  reverse?: boolean;
  duration?: number;
  delay?: number;
  radius?: number;
  path?: boolean;
};

const OrbitingCircles = memo(function OrbitingCircles({
  className,
  children,
  reverse = false,
  duration = 24,
  delay = 0,
  radius = 160,
  path = true,
}: OrbitingCirclesProps) {
  return (
    <>
      {path && (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          version="1.1"
          className="pointer-events-none absolute inset-0 size-full"
        >
          <circle
            className="stroke-blue-400/20 stroke-1"
            cx="50%"
            cy="50%"
            r={radius}
            fill="none"
            strokeDasharray="4 6"
          />
        </svg>
      )}
      <div
        style={
          {
            '--duration': duration,
            '--radius': radius,
            animationDelay: `-${delay}s`,
            animationDirection: reverse ? 'reverse' : 'normal',
          } as CSSProperties
        }
        className={cn(
          'animate-orbit absolute flex items-center justify-center rounded-full z-20',
          className
        )}
      >
        {children}
      </div>
    </>
  );
});

// ==================== TechOrbitDisplay Component ====================

export interface OrbitIconConfig {
  component: () => ReactNode;
  className?: string;
  duration?: number;
  delay?: number;
  radius?: number;
  path?: boolean;
  reverse?: boolean;
}

type TechOrbitDisplayProps = {
  iconsArray: OrbitIconConfig[];
  text?: string;
  centerNode?: ReactNode;
  className?: string;
};

const TechOrbitDisplay = memo(function TechOrbitDisplay({
  iconsArray,
  text = 'Docentia',
  centerNode,
  className,
}: TechOrbitDisplayProps) {
  return (
    <div
      className={cn(
        'relative flex h-[540px] w-full flex-col items-center justify-center overflow-hidden',
        className
      )}
    >
      <Ripple mainCircleSize={205} mainCircleOpacity={0.28} numCircles={7} />

      <div className="relative z-30 flex items-center justify-center">
        {centerNode ? (
          centerNode
        ) : (
          <span className="pointer-events-none bg-gradient-to-b from-white to-blue-300/70 bg-clip-text text-center text-5xl leading-none font-bold whitespace-pre-wrap text-transparent select-none">
            {text}
          </span>
        )}
      </div>

      {iconsArray.map((icon, index) => (
        <OrbitingCircles
          key={index}
          className={icon.className}
          duration={icon.duration}
          delay={icon.delay}
          radius={icon.radius}
          path={icon.path}
          reverse={icon.reverse}
        >
          {icon.component()}
        </OrbitingCircles>
      ))}
    </div>
  );
});

// ==================== AnimatedForm Component ====================

export type FieldType = 'text' | 'email' | 'password';

export type Field = {
  label: string;
  required?: boolean;
  type: FieldType;
  placeholder?: string;
  value?: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
};

type AnimatedFormProps = {
  header: string;
  subHeader?: string;
  fields: Field[];
  submitButton: string;
  textVariantButton?: string;
  errorField?: string;
  fieldPerRow?: number;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  googleLogin?: string;
  onGoogleLogin?: () => void;
  goTo?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  loading?: boolean;
  secondaryLoading?: boolean;
  secondaryIcon?: ReactNode;
};

export type Errors = {
  [key: string]: string;
};

const AnimatedForm = memo(function AnimatedForm({
  header,
  subHeader,
  fields,
  submitButton,
  textVariantButton,
  errorField,
  fieldPerRow = 1,
  onSubmit,
  googleLogin,
  onGoogleLogin,
  goTo,
  loading = false,
  secondaryLoading = false,
  secondaryIcon,
}: AnimatedFormProps) {
  const [visible, setVisible] = useState<boolean>(false);
  const [errors, setErrors] = useState<Errors>({});

  const toggleVisibility = () => setVisible((prev) => !prev);

  const validateForm = (event: FormEvent<HTMLFormElement>) => {
    const currentErrors: Errors = {};
    fields.forEach((field) => {
      const inputEl = (event.target as HTMLFormElement)[field.label] as
        | HTMLInputElement
        | undefined;
      const value = field.value ?? inputEl?.value ?? '';

      if (field.required && !value.trim()) {
        currentErrors[field.label] = `${field.label} es obligatorio`;
      }

      if (field.type === 'email' && value && !/\S+@\S+\.\S+/.test(value)) {
        currentErrors[field.label] = 'Ingresa un correo electrónico válido';
      }

      if (field.type === 'password' && value && value.length < 4) {
        currentErrors[field.label] = 'La contraseña es demasiado corta';
      }
    });
    return currentErrors;
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formErrors = validateForm(event);

    if (Object.keys(formErrors).length === 0) {
      setErrors({});
      onSubmit(event);
    } else {
      setErrors(formErrors);
    }
  };

  return (
    <div className="flex flex-col gap-4 w-full max-w-md mx-auto">
      <BoxReveal boxColor="#3b82f6" duration={0.35} width="100%">
        <h2 className="font-bold text-2xl sm:text-3xl text-white tracking-tight">
          {header}
        </h2>
      </BoxReveal>

      {subHeader && (
        <BoxReveal boxColor="#3b82f6" duration={0.4} width="100%">
          <p className="text-slate-300/85 text-xs sm:text-sm max-w-sm leading-relaxed">
            {subHeader}
          </p>
        </BoxReveal>
      )}

      {googleLogin && (
        <BoxReveal boxColor="#3b82f6" duration={0.4} width="100%" overflow="visible">
          <button
            type="button"
            disabled={secondaryLoading || loading}
            onClick={onGoogleLogin}
            className="g-button group/btn w-full rounded-xl h-11 font-semibold bg-[#0c1f44]/80 hover:bg-[#112958] border border-blue-400/25 text-blue-100 relative overflow-hidden transition-all cursor-pointer disabled:opacity-50"
          >
            <span className="flex items-center justify-center gap-2 text-xs sm:text-sm w-full h-full">
              {secondaryLoading ? (
                <span className="w-4 h-4 border-2 border-blue-300/30 border-t-blue-300 rounded-full animate-spin" />
              ) : (
                secondaryIcon
              )}
              <span>{secondaryLoading ? 'Conectando...' : googleLogin}</span>
            </span>
            <BottomGradient />
          </button>
        </BoxReveal>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div
          className={cn(
            'grid grid-cols-1 gap-3.5',
            fieldPerRow === 2 && 'md:grid-cols-2'
          )}
        >
          {fields.map((field) => (
            <div key={field.label} className="flex flex-col gap-1.5 w-full">
              <Label htmlFor={field.label}>
                {field.label}{' '}
                {field.required && <span className="text-blue-400">*</span>}
              </Label>

              <div className="relative w-full">
                <Input
                  id={field.label}
                  name={field.label}
                  type={
                    field.type === 'password'
                      ? visible
                        ? 'text'
                        : 'password'
                      : field.type
                  }
                  placeholder={field.placeholder}
                  value={field.value}
                  onChange={field.onChange}
                  className={field.type === 'password' ? 'pr-10' : ''}
                />

                {field.type === 'password' && (
                  <button
                    type="button"
                    onClick={toggleVisibility}
                    aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-blue-300 transition-colors cursor-pointer"
                  >
                    {visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </button>
                )}
              </div>

              {errors[field.label] && (
                <p className="text-rose-400 text-[11px] font-medium">
                  {errors[field.label]}
                </p>
              )}
            </div>
          ))}
        </div>

        {errorField && (
          <div className="text-xs px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-rose-200 font-medium">
            {errorField}
          </div>
        )}

        <button
          disabled={loading}
          className="relative group/btn w-full h-11 rounded-full border border-blue-400/60 bg-gradient-to-r from-[#0a1d44] via-[#12316b] to-[#0a1d44] text-white font-bold text-xs uppercase tracking-[0.12em] shadow-[0_0_24px_rgba(59,130,246,0.3)] hover:shadow-[0_0_32px_rgba(59,130,246,0.55)] active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50 mt-1"
          type="submit"
        >
          <span className="flex items-center justify-center gap-2">
            {loading ? (
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <span>{submitButton}</span>
                <span>→</span>
              </>
            )}
          </span>
          <BottomGradient />
        </button>

        {textVariantButton && goTo && (
          <div className="pt-1 text-center">
            <button
              type="button"
              className="text-xs text-blue-300 hover:text-white underline-offset-4 hover:underline transition-colors cursor-pointer"
              onClick={goTo}
            >
              {textVariantButton}
            </button>
          </div>
        )}
      </form>
    </div>
  );
});

const BottomGradient = () => {
  return (
    <>
      <span className="group-hover/btn:opacity-100 block transition duration-500 opacity-0 absolute h-px w-full -bottom-px inset-x-0 bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />
      <span className="group-hover/btn:opacity-100 blur-sm block transition duration-500 opacity-0 absolute h-px w-1/2 mx-auto -bottom-px inset-x-10 bg-gradient-to-r from-transparent via-blue-500 to-transparent" />
    </>
  );
};

// ==================== AuthTabs Component ====================

interface AuthTabsProps {
  formFields: {
    header: string;
    subHeader?: string;
    fields: Field[];
    submitButton: string;
    textVariantButton?: string;
  };
  goTo: (event: React.MouseEvent<HTMLButtonElement>) => void;
  handleSubmit: (event: FormEvent<HTMLFormElement>) => void;
  errorField?: string;
  loading?: boolean;
  demoLabel?: string;
  demoLoading?: boolean;
  onDemoLogin?: () => void;
}

const AuthTabs = memo(function AuthTabs({
  formFields,
  goTo,
  handleSubmit,
  errorField,
  loading,
  demoLabel,
  demoLoading,
  onDemoLogin,
}: AuthTabsProps) {
  return (
    <div className="flex flex-col justify-center items-center w-full">
      <AnimatedForm
        {...formFields}
        fieldPerRow={1}
        onSubmit={handleSubmit}
        goTo={goTo}
        errorField={errorField}
        loading={loading}
        googleLogin={demoLabel}
        secondaryLoading={demoLoading}
        onGoogleLogin={onDemoLogin}
      />
    </div>
  );
});

// ==================== Label Component ====================

interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  htmlFor?: string;
}

const Label = memo(function Label({ className, ...props }: LabelProps) {
  return (
    <label
      className={cn(
        'text-[11px] font-bold uppercase tracking-[0.1em] text-[#0B1E45] leading-none select-none',
        className
      )}
      {...props}
    />
  );
});

export {
  Input,
  BoxReveal,
  Ripple,
  OrbitingCircles,
  TechOrbitDisplay,
  AnimatedForm,
  AuthTabs,
  Label,
  BottomGradient,
};
