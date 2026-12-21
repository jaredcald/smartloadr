import { useCallback, useEffect, useState } from 'react';
import { LifterApp } from './LifterApp';
import { type Lifter, canAddLifter, loadLifters, migrateSingleUser } from './lifters';
import { Lifters } from './screens/Lifters';
import { Onboarding } from './screens/Onboarding';
import { Splash } from './screens/Splash';
import { setActiveLifter } from './storage';

type Stage = { name: 'splash' } | { name: 'lifters' } | { name: 'onboarding' } | { name: 'app'; lifter: Lifter };

/**
 * Logo, then "Who's lifting?" (or first-time setup on a new phone), then
 * that lifter's app. Data saved before lifters existed becomes the first lifter.
 */
export default function App() {
  const [lifters, setLifters] = useState<Lifter[]>(() => migrateSingleUser(Date.now()));
  const [stage, setStage] = useState<Stage>({ name: 'splash' });
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [stage]);

  const enter = (lifter: Lifter) => {
    setActiveLifter(lifter.id);
    setStage({ name: 'app', lifter });
  };
  const toLifters = () => {
    setActiveLifter(null);
    setStage(loadLifters().length ? { name: 'lifters' } : { name: 'onboarding' });
  };
  const afterSplash = useCallback(() => setStage(loadLifters().length ? { name: 'lifters' } : { name: 'onboarding' }), []);

  switch (stage.name) {
    case 'splash':
      return <Splash onDone={afterSplash} />;
    case 'lifters':
      return (
        <div className="app">
          <Lifters
            lifters={lifters}
            onEnter={enter}
            onAdd={canAddLifter(lifters) ? () => setStage({ name: 'onboarding' }) : undefined}
          />
        </div>
      );
    case 'onboarding':
      return (
        <div className="app">
          <Onboarding
            onDone={(lifter) => {
              setLifters(loadLifters());
              enter(lifter);
            }}
            onCancel={lifters.length ? () => setStage({ name: 'lifters' }) : undefined}
          />
        </div>
      );
    case 'app':
      return (
        <LifterApp
          key={stage.lifter.id}
          lifter={lifters.find((l) => l.id === stage.lifter.id) ?? stage.lifter}
          onSwitch={toLifters}
          onLiftersChanged={setLifters}
        />
      );
  }
}
