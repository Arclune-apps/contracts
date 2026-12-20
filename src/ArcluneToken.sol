// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

interface IPoolManager {
    struct PoolKey {
        address currency0;
        address currency1;
        uint24 fee;
        int24 tickSpacing;
        address hooks;
    }

    function initialize(PoolKey memory key, uint160 sqrtPriceX96) external returns (int24 tick);
}

/// @title ArcluneToken
/// @notice Plain ERC-20 for the Arclune Launchpad, deployed straight from the creator's wallet (no Arclune contract).
/// Fixed supply of 1,000,000,000, all minted to the creator at deploy. No owner, no further minting, no tax,
/// blacklist or pause. `pair` and `meta` are display information for Explore.
/// @dev The launch pool (1% fee, tick spacing 200, no hooks) is initialized inside the constructor at the creator's
/// price, so nobody can initialize it first at another price between deploy and opening the pool.
contract ArcluneToken {
    string public name;
    string public symbol;
    uint8 public constant decimals = 18;
    uint256 public constant totalSupply = 1_000_000_000 ether;

    address public immutable creator;
    /// @notice Aset pasangan pool peluncuran (address(0) = ETH native).
    address public immutable pair;
    /// @notice JSON kecil: {"about": "...", "image": "https://..."}.
    string public meta;

    address private constant PERMIT2 = 0x000000000022D473030F116dDEE9F6B43aC78BA3;
    /// @dev Uniswap v4 PoolManager on Robinhood Chain (same address on mainnet 4663 and the development network 46630).
    address private constant POOL_MANAGER = 0x8366a39CC670B4001A1121B8F6A443A643e40951;
    uint24 private constant LAUNCH_FEE = 10_000;
    int24 private constant LAUNCH_SPACING = 200;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    /// @notice Launch marker; Explore searches the whole chain for this event.
    event ArcluneLaunch(address indexed creator, address indexed pair);

    /// @param sqrtPriceIfToken0 Starting sqrtPriceX96 when this token sorts as currency0.
    /// @param sqrtPriceIfToken1 Starting sqrtPriceX96 when this token sorts as currency1.
    /// The token address is only final at deploy, so both are passed and the right one is used here.
    constructor(string memory name_, string memory symbol_, string memory meta_, address pair_, uint160 sqrtPriceIfToken0, uint160 sqrtPriceIfToken1) {
        name = name_;
        symbol = symbol_;
        meta = meta_;
        pair = pair_;
        creator = msg.sender;
        balanceOf[msg.sender] = totalSupply;
        emit Transfer(address(0), msg.sender, totalSupply);
        // Initial creator allowance to Permit2 (official Uniswap contract, same address on every chain) so opening
        // the pool needs no separate approve transaction. The creator can revoke it at any time with approve(PERMIT2, 0).
        allowance[msg.sender][PERMIT2] = type(uint256).max;
        emit Approval(msg.sender, PERMIT2, type(uint256).max);
        bool token0 = address(this) < pair_;
        IPoolManager(POOL_MANAGER).initialize(
            IPoolManager.PoolKey({
                currency0: token0 ? address(this) : pair_,
                currency1: token0 ? pair_ : address(this),
                fee: LAUNCH_FEE,
                tickSpacing: LAUNCH_SPACING,
                hooks: address(0)
            }),
            token0 ? sqrtPriceIfToken0 : sqrtPriceIfToken1
        );
        emit ArcluneLaunch(msg.sender, pair_);
    }

    function approve(address spender, uint256 value) external returns (bool) {
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transfer(address to, uint256 value) external returns (bool) {
        _move(msg.sender, to, value);
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        if (allowed != type(uint256).max) {
            require(allowed >= value, "allowance");
            unchecked {
                allowance[from][msg.sender] = allowed - value;
            }
        }
        _move(from, to, value);
        return true;
    }

    function _move(address from, address to, uint256 value) private {
        uint256 bal = balanceOf[from];
        require(bal >= value, "balance");
        unchecked {
            balanceOf[from] = bal - value;
            balanceOf[to] += value;
        }
        emit Transfer(from, to, value);
    }
}
