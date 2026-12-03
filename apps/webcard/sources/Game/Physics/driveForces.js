export const driveTuning = {
    steeringAmplitude: 0.5,
    engineForceAmplitude: 300,
    boostMultiplier: 2,
    topSpeed: 5,
    topSpeedBoost: 40,
    brakeAmplitude: 35,
    idleBrake: 0.06,
    reverseBrake: 0.4,
}

/** @param {typeof driveTuning} tuning */
export function driveForces(tuning, accelerating, braking, steering, boosting, speed, goingForward, seconds)
{
    const limit = tuning.topSpeed + (tuning.topSpeedBoost - tuning.topSpeed) * boosting
    const overflow = Math.max(0, speed - limit)
    let engineForce = accelerating * (1 + boosting * tuning.boostMultiplier) * tuning.engineForceAmplitude / (1 + overflow) * seconds
    let brake = !braking && Math.abs(accelerating) < 0.1 ? tuning.idleBrake : braking
    if(speed > 0.5 && ((accelerating > 0 && !goingForward) || (accelerating < 0 && goingForward)))
    {
        brake = tuning.reverseBrake
        engineForce = 0
    }
    return { engineForce, brake: brake * tuning.brakeAmplitude * seconds, steer: steering * tuning.steeringAmplitude }
}
