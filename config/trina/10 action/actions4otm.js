function logmsg(msg) {
	common.getLogger("***actions4otm.js***").info(msg);
}

// 海南天合国际业务
/*一、查询该运单所在提单下，所有运单信息
二、检查是否有已确认、已计入海南天合的运单；是否有已计入海南天合的运单；记录是否有ETD时间和记录ETD；记录运单gid
三、校验该提单下是否有已被确认的运单，有则继续，无则else进入步骤四
	3.1、查询已被确认的运单中，是否有被计入海南天合的运单。有则本单不校验直接计入海南天合，无则结束，本单也不计入海南天合；
	3.2、查询已确认且被计入海南天合的运单上，所记录的额度记录表id、海南结算账套、ERPID、预算号；并根据本单查询本单结算公司、结算公司erpID；
	3.3、根据结算公司erpid查询加成比例(无则算作1)
	3.4、查询etd时间，并查询ETD时间之前的汇率；
		i、查询正向汇率
		ii、查询逆向汇率
	3.5、根据汇率、加成比例计算海南天合费用，并更新至本运单；无汇率则结束
	3.6、更新运单上的海南天合结算相关字段
	3.7、插入占用额度表，用于取消调度，回调额度
	3.8、根据占用额度明细表，刷新月度额度记录的额度
四、提单下没有-已被确认的运单
	查询加成比例
	4.1、查询本提单下所有运单，是否有ETD时间，有则记录(v_etd_date)并继续，无则退出
	4.2、判断是否需要调整为海南天合(若提单下有运单被计入海南天合，则继续；若没有，则进入4.3，查询本单是否符合海南结算调整)；
		有运单被调整为海南天合，则：
		4.2.1、获取计入海南天合运单的，海南结算相关信息
		4.2.2、根据海南结算账套，查询对应的需要被调整的销售区域、结算公司信息；查询对应的海南结算额度记录表数据
		4.2.3、循环提单下所有运单，计算总占用额度，若总占用额度是否超支，是则回退，否则计入
			4.2.3.1、循环到本单，已被计入海南天合，则直接累加占用额度
			4.2.3.2、循环到本单，没有被计入海南天合，则按照加成比例和汇率计算占用额度并累加
				a、获取加成比例
				b、获取汇率
					i、查询正向汇率-v_etd_date
					ii、查询逆向汇率
				c、计算费用
				d、累加本提单所需额度、已用额度
				e、将提单号、运单号、加成比例、正反汇率、占用额度、月度额度记录表id、原金额、加成后金额存入中间表
		4.2.4、循环结束，判断累加的已用额度，是否超支，是则进入[4.2.5]循环数组，清空占用额度记录，否则继续
			4.2.4.1、根据月度额度记录表id重新查询已用额度，加上本提单所需额度，判断是否超支，是则进入[4.2.4.1]循环数组，清空占用额度记录，否则继续
				i、根据中间表map数据，更新运单上海南结算字段
				ii、插入占用额度表，用于取消调度，回调额度
				iii、刷新该海南账套额度记录表额度
			4.2.4.2、循环数组，清空占用额度记录-刷新该海南账套额度记录表额度
		4.2.5、循环数组，清空占用额度记录-刷新该海南账套额度记录表额度
	4.3、提单下没有被计入海南天合的运单，则检查本单是否符合，是则继续，否则结束
		计算总占用额度
		4.3.1、查询所有海南天合结算公司基础数据及对应的erpid、预算号基础数据--按照优先级排序；
			a、查询海南天合结算账套基础数据
			b、循环海南天合结算账套基础数据，分别查询当月月度开票额度表记录(有则获取，无则新增)--记录月开票额度、已用额度、记录表id；
		4.3.2、循环海南天合结算账套基础数据，分别检查结算公司、销售区域是否符合，并计算合计费用是否超支，超支则下一个，不超支则计入本海南账套
			4.3.2.1、检查原来是否超支，是则下一个，否则继续计算
			4.3.2.2、未超支，检查本单运单是否符合条件，是则检查是否超支，否则下一个
			4.3.2.3、检查是否超支，是则下一个，否则计入本账套
			4.3.2.4、未超支，则计入本海南账套
				i、根据中间表map数据，更新运单上海南结算字段
				ii、插入占用额度表，用于取消调度，回调额度
			4.3.2.5、刷新该海南账套额度记录表额度；*/
actions.oversea_to_hainan = function($,namespace,request,response){
  logmsg("========oversea_to_hainan=======")
	var data = request.body.selectedRows[0].header;
  logmsg("=========data==========" + data)
  var shipment_xid = data.shipment_xid;
  var shipment_gid = "TRINA." + data.shipment_xid;

	// 230717 gaoyang 销售区域=EU，承运商有海外结算主体(location.attribute11)的海运段不计入海南天合
	var shipment_check_sql = "select shipment_gid,shipment_xid,servprov_gid,attribute_number4 from shipment where shipment_gid = '"+ shipment_gid +"' and attribute_number4 <> (case when (servprov_gid in (select location_gid from location where attribute5='承运商' and attribute11 is not null) and attribute17 = 'EU') then 3 else 999 end)"
  logmsg("=========shipment_check_sql==========" + shipment_check_sql)
	var shipment_check = $.queryService.jdbcTemplate.queryForList(shipment_check_sql);
	if (shipment_check.length > 0) {
		// 参数定义
		var confirmed_flag = false; //提单下是否有已确认运单
		var confirmed_hainaned_flag = false;  //提单下是否有被计入海南天合的已确认运单
		var hainaned_flag = false;  //提单下是否有被计入海南天合的运单
		var etd_flag = false; //提单下是否查询到etd时间
		var v_etd_date;  //提单下其中一单的etd时间
		var bs_gid_list = common.arrayList();	//提单下所有运单的gid
		var bs_gid_str = ''; 	//提单下所有运单的gid
		var current_bs = common.hashMap();	//触发逻辑的本单运单
		var check_serv_map = common.hashMap();	//有国际结算主体的供应商

		// 一、查询该运单所在提单下，所有运单信息
		var bl_bs_sql = "select shipment_gid,shipment_xid,attribute1,attribute12,attribute17,attribute_number4,servprov_gid,hainan_attribute1,hainan_attribute2,HAINAN_ATTRIBUTE_NUMBER3,HAINAN_ATTRIBUTE_NUMBER4,HAINAN_ATTRIBUTE_NUMBER5,USER_DEFINED1_ICON_GID,ATTRIBUTE3,T_ACTUAL_COST_CURRENCY_GID,TOTAL_ACTUAL_COST,ATTRIBUTE_DATE6 from shipment where attribute1 = (select attribute1 from shipment where shipment_gid = '"+ shipment_gid +"')";
		logmsg("=========bl_bs_sql==========" + bl_bs_sql)
		var bl_bs_list = $.queryService.jdbcTemplate.queryForList(bl_bs_sql);
		logmsg("=========bl_bs_list==========" + bl_bs_list)

		// 二、检查是否有已确认、已计入海南天合的运单；是否有已计入海南天合的运单；记录是否有ETD时间和记录ETD；记录运单gid
		for (var i = 0; i < bl_bs_list.length; i++) {

			if (!_isNullOrEmpty(bl_bs_list[i].ATTRIBUTE_DATE6)) {
				etd_flag = true;  //提单下查询到etd时间
				v_etd_date = bl_bs_list[i].ATTRIBUTE_DATE6;  //提单下查询到的etd时间
			}
			
			var serv_flag = false;
			if (bl_bs_list[i].attribute17 == 'EU' && (bl_bs_list[i].attribute_number4 == 3 || bl_bs_list[i].attribute_number4 == '3')) {
				if (!check_serv_map[bl_bs_list[i].servprov_gid]) {
					var check_serv_list = $.queryService.select("location").eq("location_gid",bl_bs_list[i].servprov_gid).eq("attribute5","承运商").findAll("attribute11");
					if (check_serv_list.length > 0) {
						check_serv_map[bl_bs_list[i].servprov_gid] = _isNullOrEmpty(check_serv_list[0].attribute11) ? 'N' : 'Y';
					}
				}
				serv_flag = (check_serv_map[bl_bs_list[i].servprov_gid]=='Y') ? true : false;
			}

			if (serv_flag) {
				bl_bs_list.remove(i);
				i--;
				continue;
			}

			if (bl_bs_list[i].USER_DEFINED1_ICON_GID == 'TRINA.BS_CONFIRMED') {
				logmsg("=========bl_bs_list[i].USER_DEFINED1_ICON_GID==========" + bl_bs_list[i].USER_DEFINED1_ICON_GID)
				logmsg("=========bl_bs_list[i].shipment_xid==========" + bl_bs_list[i].shipment_xid)
				confirmed_flag = true;  //提单下有已确认运单
				if (!_isNullOrEmpty(bl_bs_list[i].HAINAN_ATTRIBUTE_NUMBER3)) {
					logmsg("=========bl_bs_list[i].HAINAN_ATTRIBUTE_NUMBER3==========" + bl_bs_list[i].HAINAN_ATTRIBUTE_NUMBER3)
					logmsg("=========bl_bs_list[i].shipment_xid==========" + bl_bs_list[i].shipment_xid)
					confirmed_hainaned_flag = true; //提单下有被计入海南天合的已确认运单
				}
			}
			if (!_isNullOrEmpty(bl_bs_list[i].HAINAN_ATTRIBUTE_NUMBER3)) {
				logmsg("=========bl_bs_list[i].HAINAN_ATTRIBUTE_NUMBER3==========" + bl_bs_list[i].HAINAN_ATTRIBUTE_NUMBER3)
				logmsg("=========bl_bs_list[i].shipment_xid==========" + bl_bs_list[i].shipment_xid)
				hainaned_flag = true; //提单下有被计入海南天合的运单
			}
			// 记录运单gid
			bs_gid_list.add(bl_bs_list[i].shipment_gid);
			if (bs_gid_str == '') {
				bs_gid_str = "'" + bl_bs_list[i].shipment_gid + "'";
			}else {
				bs_gid_str = bs_gid_str + ",'" + bl_bs_list[i].shipment_gid + "'";
			}
			// 记录本单运单
			if (shipment_gid == bl_bs_list[i].shipment_gid) {
				current_bs = bl_bs_list[i];
			}
		}
		logmsg("===========bs_gid_str==========" + bs_gid_str);

		// 三、校验该提单下是否有已被确认的运单，有则继续，无则else进入步骤四
		if (confirmed_flag) {
			// 3.1、查询已被确认的运单中，是否有被计入海南天合的运单。有则本单不校验直接计入海南天合，无则结束，本单也不计入海南天合；
			if (confirmed_hainaned_flag) {
				// 3.2、查询已确认且被计入海南天合的运单上，所记录的额度记录表id、海南结算账套、ERPID、预算号；并根据本单查询本单结算公司、结算公司erpID；
				var v_hainan_inv_id;  //额度占用记录表id
				var v_hn_ac_set;  //海南结算账套
				var v_hn_erp_id;  //海南结算账套erpId
				var v_hn_budget_id; //海南结算预算号
				var v_clear_company;  //本单结算公司
				var v_erp_id; //本单结算公司erpid
				var v_currency; //本单币种
				var v_cost_old; //本单费用
				var v_addition_proportions = 1; //加成比例
				var v_exchange_rate_p = null;  //正向汇率
				var v_exchange_rate_n = null;  //逆向汇率
				var v_cost_new = 0; //加成后新费用
				var v_cost_new_quota = 0; //占用额度
				for (var i = 0; i < bl_bs_list.length; i++) {
					if ((!_isNullOrEmpty(bl_bs_list[i].HAINAN_ATTRIBUTE_NUMBER3)) && (bl_bs_list[i].USER_DEFINED1_ICON_GID == 'TRINA.BS_CONFIRMED')){
						v_hainan_inv_id = bl_bs_list[i].HAINAN_ATTRIBUTE_NUMBER3;
						v_hn_ac_set = bl_bs_list[i].hainan_attribute1;
						v_hn_erp_id = bl_bs_list[i].HAINAN_ATTRIBUTE_NUMBER4;
						v_hn_budget_id = bl_bs_list[i].hainan_attribute2;
					}
					if (bl_bs_list[i].shipment_xid == shipment_xid) {
						v_clear_company = bl_bs_list[i].ATTRIBUTE3
						v_currency = bl_bs_list[i].T_ACTUAL_COST_CURRENCY_GID
						v_cost_old = bl_bs_list[i].TOTAL_ACTUAL_COST
					}
				}
				v_clear_company = (v_clear_company == 'TCZ[N]') ? 'TCZ' : ((v_clear_company == 'TST[N]') ? 'TST' : v_clear_company);
				var erp_id_sql = "select id from TRI_ERP_ID where code = '"+ v_clear_company +"'";
				logmsg("=========erp_id_sql==========" + erp_id_sql)
				var erp_id_list = $.queryService.jdbcTemplate.queryForList(erp_id_sql);
				logmsg("=========erp_id_list==========" + erp_id_list)
				if (erp_id_list.length > 0) {
					v_erp_id = erp_id_list[0].id;
				}
				// 3.3、根据结算公司erpid查询加成比例(无则算作1)
				var frt_rate_sql = "SELECT FRT_RATE FROM tri_frt_rate WHERE ORG_ID = '"+ v_erp_id +"'"
				logmsg("=========frt_rate_sql==========" + frt_rate_sql)
				var frt_rate_list = $.queryService.jdbcTemplate.queryForList(frt_rate_sql);
				logmsg("=========frt_rate_list==========" + frt_rate_list)
				if (frt_rate_list.length > 0) {
					v_addition_proportions = (_isNullOrEmpty(frt_rate_list[0].FRT_RATE) || frt_rate_list[0].FRT_RATE == 0 || frt_rate_list[0].FRT_RATE == '0') ? 1 : parseFloat(frt_rate_list[0].FRT_RATE);
				}
				// 3.4、查询etd时间，并查询ETD时间之前的汇率；
				if (v_currency == 'CNY' || v_currency == 'RMB') {
					v_exchange_rate_p = 1;
					v_exchange_rate_n = 1;
				}else {
					// i、查询正向汇率-v_etd_date
					var v_exchange_rate_p_sql = "SELECT EXCHANGE_RATE FROM (SELECT T.CURRENCY_EXCHANGE_RATE_ID, T.EFFECTIVE_DATE, T.EXCHANGE_RATE FROM CURRENCY_EXCHANGE_RATE T WHERE TO_CURRENCY_GID = 'CNY' AND FROM_CURRENCY_GID = '"+ v_currency +"' AND EXCHANGE_RATE_GID = 'TRINA_DEFAULT' AND";
					if (!_isNullOrEmpty(v_etd_date)) {
						v_exchange_rate_p_sql = v_exchange_rate_p_sql + " to_date('"+ v_etd_date.toString().split('.')[0] +"','yyyy-mm-dd hh24:mi:ss')";
					}else {
						v_exchange_rate_p_sql = v_exchange_rate_p_sql + " sysdate";
					}
					v_exchange_rate_p_sql = v_exchange_rate_p_sql + " >= EFFECTIVE_DATE ORDER BY EFFECTIVE_DATE DESC) WHERE ROWNUM = 1"
					logmsg("=========v_exchange_rate_p_sql==========" + v_exchange_rate_p_sql)
					var v_exchange_rate_p_list = $.queryService.jdbcTemplate.queryForList(v_exchange_rate_p_sql);
					logmsg("=========v_exchange_rate_p_list==========" + v_exchange_rate_p_list)
					if (v_exchange_rate_p_list.length > 0) {
						v_exchange_rate_p = v_exchange_rate_p_list[0].EXCHANGE_RATE;
					}else {
						// ii、查询逆向汇率
						var v_exchange_rate_n_sql = "SELECT EXCHANGE_RATE FROM (SELECT T.CURRENCY_EXCHANGE_RATE_ID, T.EFFECTIVE_DATE, T.EXCHANGE_RATE FROM CURRENCY_EXCHANGE_RATE T WHERE TO_CURRENCY_GID = '"+ v_currency +"' AND FROM_CURRENCY_GID = 'CNY' AND EXCHANGE_RATE_GID = 'TRINA_DEFAULT' AND"
						if (!_isNullOrEmpty(v_etd_date)) {
							v_exchange_rate_n_sql = v_exchange_rate_n_sql + " to_date('"+ v_etd_date.toString().split('.')[0] +"','yyyy-mm-dd hh24:mi:ss')";
						}else {
							v_exchange_rate_n_sql = v_exchange_rate_n_sql + " sysdate";
						}
						v_exchange_rate_n_sql = v_exchange_rate_n_sql + " >= EFFECTIVE_DATE ORDER BY EFFECTIVE_DATE DESC) WHERE ROWNUM = 1"
						logmsg("=========v_exchange_rate_n_sql==========" + v_exchange_rate_n_sql)
						var v_exchange_rate_n_list = $.queryService.jdbcTemplate.queryForList(v_exchange_rate_n_sql);
						logmsg("=========v_exchange_rate_n_list==========" + v_exchange_rate_n_list)
						if (v_exchange_rate_n_list.length > 0) {
							v_exchange_rate_n = v_exchange_rate_n_list[0].EXCHANGE_RATE;
						}
					}
				}
				// 3.5、根据汇率、加成比例计算海南天合费用，并更新至本运单；无汇率则结束
				if (v_exchange_rate_p || v_exchange_rate_n) {
					if (v_exchange_rate_p) {
						var v_cost_new = v_cost_old*v_addition_proportions;
						var v_cost_new_quota = v_cost_new*v_exchange_rate_p;
					}else if (v_exchange_rate_n) {
						var v_cost_new = v_cost_old*v_addition_proportions;
						var v_cost_new_quota = v_cost_new/v_exchange_rate_n;
					}
					// 3.6、更新运单上的海南天合结算相关字段
					var update_bs_sql = "UPDATE SHIPMENT SET hainan_attribute1 = "+ splicingNullStrToSql(v_hn_ac_set) +","//'TIL(HN)',
					+"hainan_attribute2 = "+ splicingNullStrToSql(v_hn_budget_id) +","//'BOV99',
					+"hainan_attribute_number1 = "+ splicingNullStrToSql(v_cost_new) +","  //新费用
					+"hainan_attribute_number2 = "+ splicingNullStrToSql(v_cost_old) +","  //原费用
					+"hainan_attribute_number3 = "+ splicingNullStrToSql(v_hainan_inv_id) +","  //额度记录表id
					+"hainan_attribute_number4 = "+ splicingNullStrToSql(v_hn_erp_id) +","  //7665//海南天合ERPid
					+"hainan_attribute_number5 = "+ splicingNullStrToSql(v_cost_new_quota) +","  //占用额度
					+"hainan_attribute_number6 = "+ splicingNullStrToSql(v_exchange_rate_p) +","  //正向汇率
					+"hainan_attribute_number7 = "+ splicingNullStrToSql(v_exchange_rate_n) +","  //反向汇率
					+"hainan_attribute_number8 = "+ splicingNullStrToSql(v_addition_proportions) +" "  //加成比例
					+"WHERE SHIPMENT_GID = '"+ shipment_gid +"'";
					logmsg("=========update_bs_sql==========" + update_bs_sql)
					$.queryService.jdbcTemplate.update(update_bs_sql);
					// 3.7、插入占用额度表，用于取消调度，回调额度
					var insert_sql = "INSERT INTO tri_hainan_hw_quota (ID,SHIPMENT_GID,HAINAN_QUOTA_ID,USED_QUOTA,INSERT_DATE) (SELECT SEQ_HAINAN_HW_ID.NEXTVAL,'"+ shipment_gid +"',"+ splicingNullStrToSql(v_hainan_inv_id) +","+ v_cost_new_quota +",SYSDATE -1/3 FROM DUAL)"
					logmsg("=========insert_sql==========" + insert_sql)
					$.queryService.jdbcTemplate.update(insert_sql);
					// 3.8、根据占用额度明细表，刷新月度额度记录的额度
					var update_sql = "UPDATE TRI_HAINAN_INVOICING_QUOTA SET USED_QUOTA = (SELECT NVL(SUM(USED_QUOTA),0) FROM tri_hainan_hw_quota WHERE HAINAN_QUOTA_ID = "+ splicingNullStrToSql(v_hainan_inv_id) +") WHERE ID = "+ splicingNullStrToSql(v_hainan_inv_id) +" ";
					logmsg("=========update_sql==========" + update_sql)
					$.queryService.jdbcTemplate.update(update_sql);
				}
			}else {
				logmsg("========提单["+ bl_bs_list[0].attribute1 +"]下已确认的运单中，没有被计入海南天合的运单，则本单["+ shipment_xid +"]也不计入========")
			}
		}else {
			// 四、提单下没有-已被确认的运单
			// 查询加成比例
			var erp_addition_proportions_sql = "select * from tri_frt_rate";
			var erp_addition_proportions = $.queryService.jdbcTemplate.queryForList(erp_addition_proportions_sql);
			var addition_proportions = common.hashMap();
			for (var erpi = 0; erpi < erp_addition_proportions.length; erpi++) {
				if (!addition_proportions[erp_addition_proportions[erpi].org_id]) {
					addition_proportions[erp_addition_proportions[erpi].org_id] = erp_addition_proportions[erpi].frt_rate
				}
			}
			logmsg("============erp_addition_proportions============"+erp_addition_proportions)
			logmsg("============addition_proportions============"+addition_proportions)
			// 4.1、查询本提单下所有运单，是否有ETD时间，有则记录(v_etd_date)并继续，无则退出
			if (etd_flag) {
				// 4.2、判断是否需要调整为海南天合(若提单下有运单被计入海南天合，则继续；若没有，则进入4.3，查询本单是否符合海南结算调整)；
				var etd_date = new Date(v_etd_date);  //日期
				var select_date = etd_date.getFullYear() + '-' + common.getMonthToMon(etd_date.getMonth());
				logmsg("============select_date============"+select_date)
				if (hainaned_flag) {
					//有运单被调整为海南天合
					// 4.2.1、获取计入海南天合运单的，海南结算相关信息
					var v_hainan_inv_id;  //额度占用记录表id
					var v_hn_ac_set;  //海南结算账套
					var v_hn_erp_id;  //海南结算账套erpId
					var v_hn_budget_id; //海南结算预算号
					for (var i = 0; i < bl_bs_list.length; i++) {
						// if ((!_isNullOrEmpty(bl_bs_list[i].HAINAN_ATTRIBUTE_NUMBER3)) && (bl_bs_list[i].USER_DEFINED1_ICON_GID == 'TRINA.BS_CONFIRMED')){
							if (!_isNullOrEmpty(bl_bs_list[i].HAINAN_ATTRIBUTE_NUMBER3)){
								v_hainan_inv_id = bl_bs_list[i].HAINAN_ATTRIBUTE_NUMBER3;
								v_hn_ac_set = bl_bs_list[i].hainan_attribute1;
								v_hn_erp_id = bl_bs_list[i].HAINAN_ATTRIBUTE_NUMBER4;
								v_hn_budget_id = bl_bs_list[i].hainan_attribute2;
								break;
							}
						}
						//4.2.2、根据海南结算账套，查询对应的需要被调整的销售区域、结算公司信息；查询对应的海南结算额度记录表数据
						var sales_zone_list = $.queryService.select("basemodel").eq("query_type","SETTLEMENT_TO_HAINAN").eq("sou1",v_hn_ac_set).isNull("is_active").findAll();
						var clear_company_list = $.queryService.select("basemodel").eq("query_type","CLEAR_COMPANY_TO_HAINAN").eq("sou1",v_hn_ac_set).findAll();
						logmsg("=========sales_zone_list==========" + sales_zone_list)
						logmsg("=========clear_company_list==========" + clear_company_list)
						var hainan_invoicing_quota_sql = "SELECT ID,INVOICING_QUOTA,USED_QUOTA FROM TRI_HAINAN_INVOICING_QUOTA WHERE ID = '"+ v_hainan_inv_id +"'";
						logmsg("=========hainan_invoicing_quota_sql==========" + hainan_invoicing_quota_sql)
						var hainan_invoicing_quota_list = $.queryService.jdbcTemplate.queryForList(hainan_invoicing_quota_sql);
						logmsg("=========hainan_invoicing_quota_list==========" + hainan_invoicing_quota_list)
						if (hainan_invoicing_quota_list.length > 0) {
							var hainan_invoicing_quota = hainan_invoicing_quota_list[0];
							// 4.2.3、循环提单下所有运单，计算总占用额度，若总占用额度是否超支，是则回退，否则计入
							var v_check_loop_quota = 0; //本提单占用累加额度初始化为0
							var v_used_quota = parseFloat(hainan_invoicing_quota.USED_QUOTA); //已用额度累加
							var v_invoicing_quota = parseFloat(hainan_invoicing_quota.INVOICING_QUOTA); //总额度
							var tri_hainan_hw_middle_map = common.hashMap();	//中间记录map--代替插中间表-tri_hainan_hw_middle
							for (var i = 0; i < bl_bs_list.length; i++) {
								if (!_isNullOrEmpty(bl_bs_list[i].HAINAN_ATTRIBUTE_NUMBER3) && !_isNullOrEmpty(bl_bs_list[i].HAINAN_ATTRIBUTE_NUMBER5)) {
									// 4.2.3.1、循环到本单，已被计入海南天合，则直接累加占用额度
									// v_check_loop_quota = v_check_loop_quota + bl_bs_list[i].HAINAN_ATTRIBUTE_NUMBER5;
									// v_used_quota = v_used_quota + bl_bs_list[i].HAINAN_ATTRIBUTE_NUMBER5;
								}else {
									// 4.2.3.2、循环到本单，没有被计入海南天合，则按照加成比例和汇率计算占用额度并累加
									var v_clear_company = bl_bs_list[i].ATTRIBUTE3;  //本单结算公司
									var v_erp_id; //本单结算公司erpid
									var v_currency = bl_bs_list[i].T_ACTUAL_COST_CURRENCY_GID; //本单币种
									var v_cost_old = parseFloat(bl_bs_list[i].TOTAL_ACTUAL_COST); //本单费用
									var v_addition_proportions = 1; //加成比例
									var v_exchange_rate_p = null;  //正向汇率
									var v_exchange_rate_n = null;  //逆向汇率
									var v_cost_new = 0; //加成后新费用
									var v_cost_new_quota = 0; //占用额度

									v_clear_company = (v_clear_company == 'TCZ[N]') ? 'TCZ' : ((v_clear_company == 'TST[N]') ? 'TST' : v_clear_company);
									var erp_id_sql = "select id from TRI_ERP_ID where code = '"+ v_clear_company +"'";
									logmsg("=========erp_id_sql==========" + erp_id_sql)
									var erp_id_list = $.queryService.jdbcTemplate.queryForList(erp_id_sql);
									logmsg("=========erp_id_list==========" + erp_id_list)
									if (erp_id_list.length > 0) {
										v_erp_id = erp_id_list[0].id;
									}
									// a、获取加成比例
									v_addition_proportions = _isNullOrEmpty(addition_proportions[v_erp_id]) ? 1 : addition_proportions[v_erp_id];
									// b、获取汇率
									if (v_currency == 'CNY' || v_currency == 'RMB') {
										v_exchange_rate_p = 1;
										v_exchange_rate_n = 1;
									}else {
										// i、查询正向汇率-v_etd_date
										var v_exchange_rate_p_sql = "SELECT EXCHANGE_RATE FROM (SELECT T.CURRENCY_EXCHANGE_RATE_ID, T.EFFECTIVE_DATE, T.EXCHANGE_RATE FROM CURRENCY_EXCHANGE_RATE T WHERE TO_CURRENCY_GID = 'CNY' AND FROM_CURRENCY_GID = '"+ v_currency +"' AND EXCHANGE_RATE_GID = 'TRINA_DEFAULT' AND";
										if (!_isNullOrEmpty(v_etd_date)) {
											v_exchange_rate_p_sql = v_exchange_rate_p_sql + " to_date('"+ v_etd_date.toString().split('.')[0] +"','yyyy-mm-dd hh24:mi:ss')";
										}else {
											v_exchange_rate_p_sql = v_exchange_rate_p_sql + " sysdate";
										}
										v_exchange_rate_p_sql = v_exchange_rate_p_sql + " >= EFFECTIVE_DATE ORDER BY EFFECTIVE_DATE DESC) WHERE ROWNUM = 1"
										logmsg("=========v_exchange_rate_p_sql==========" + v_exchange_rate_p_sql)
										var v_exchange_rate_p_list = $.queryService.jdbcTemplate.queryForList(v_exchange_rate_p_sql);
										logmsg("=========v_exchange_rate_p_list==========" + v_exchange_rate_p_list)
										if (v_exchange_rate_p_list.length > 0) {
											v_exchange_rate_p = v_exchange_rate_p_list[0].EXCHANGE_RATE;
										}else {
											// ii、查询逆向汇率
											var v_exchange_rate_n_sql = "SELECT EXCHANGE_RATE FROM (SELECT T.CURRENCY_EXCHANGE_RATE_ID, T.EFFECTIVE_DATE, T.EXCHANGE_RATE FROM CURRENCY_EXCHANGE_RATE T WHERE TO_CURRENCY_GID = '"+ v_currency +"' AND FROM_CURRENCY_GID = 'CNY' AND EXCHANGE_RATE_GID = 'TRINA_DEFAULT' AND"
											if (!_isNullOrEmpty(v_etd_date)) {
												v_exchange_rate_n_sql = v_exchange_rate_n_sql + " to_date('"+ v_etd_date.toString().split('.')[0] +"','yyyy-mm-dd hh24:mi:ss')";
											}else {
												v_exchange_rate_n_sql = v_exchange_rate_n_sql + " sysdate";
											}
											v_exchange_rate_n_sql = v_exchange_rate_n_sql + " >= EFFECTIVE_DATE ORDER BY EFFECTIVE_DATE DESC) WHERE ROWNUM = 1"
											logmsg("=========v_exchange_rate_n_sql==========" + v_exchange_rate_n_sql)
											var v_exchange_rate_n_list = $.queryService.jdbcTemplate.queryForList(v_exchange_rate_n_sql);
											logmsg("=========v_exchange_rate_n_list==========" + v_exchange_rate_n_list)
											if (v_exchange_rate_n_list.length > 0) {
												v_exchange_rate_n = v_exchange_rate_n_list[0].EXCHANGE_RATE;
											}
										}
									}
									// c、计算费用
									if (v_exchange_rate_p || v_exchange_rate_n) {
										if (v_exchange_rate_p) {
											v_cost_new = v_cost_old*v_addition_proportions;
											v_cost_new_quota = v_cost_new*v_exchange_rate_p;
										}else if (v_exchange_rate_n) {
											v_cost_new = v_cost_old*v_addition_proportions;
											v_cost_new_quota = v_cost_new/v_exchange_rate_n;
										}
										// d、累加本提单所需额度、已用额度
										v_check_loop_quota = v_check_loop_quota + v_cost_new_quota;
										v_used_quota = v_used_quota + v_cost_new_quota;
										// e、将提单号、运单号、加成比例、正反汇率、占用额度、月度额度记录表id、原金额、加成后金额存入中间表
										var map = common.hashMap();
										map.put("v_addition_proportions",v_addition_proportions);
										map.put("v_exchange_rate_p",v_exchange_rate_p);
										map.put("v_exchange_rate_n",v_exchange_rate_n);
										map.put("v_cost_new_quota",v_cost_new_quota);
										map.put("v_hainan_inv_id",v_hainan_inv_id);
										map.put("v_cost_old",v_cost_old);
										map.put("v_cost_new",v_cost_new);
										tri_hainan_hw_middle_map[bl_bs_list[i].shipment_gid] = map;
										// var insert_middle_sql = "INSERT INTO tri_hainan_hw_middle(ID,BL_NO,SHIPMENT_GID,ATTRIBUTE_NUMBER1,ATTRIBUTE_NUMBER2,ATTRIBUTE_NUMBER3,ATTRIBUTE_NUMBER4,ATTRIBUTE_NUMBER5,ATTRIBUTE_NUMBER6,ATTRIBUTE_NUMBER7) (SELECT SEQ_HAINAN_HW_MIDDLE_ID.NEXTVAL,'"+ bl_bs_list[i].attribute1 +"','"+ bl_bs_list[i].shipment_gid +"','"+ splicingNullStrToSql(v_addition_proportions) +"',"+ splicingNullStrToSql(v_exchange_rate_p) +","+ splicingNullStrToSql(v_exchange_rate_n) +","+ splicingNullStrToSql(v_cost_new_quota) +","+ splicingNullStrToSql(v_hainan_inv_id) +","+ splicingNullStrToSql(v_cost_old) +","+ splicingNullStrToSql(v_cost_new) +" FROM DUAL)"
										// logmsg("=========insert_middle_sql==========" + insert_middle_sql)
										// $.queryService.jdbcTemplate.update(insert_middle_sql);
									}
								}
							}
							// 4.2.4、循环结束，判断累加的已用额度，是否超支，是则进入[4.2.5]循环数组，清空占用额度记录，否则继续
							logmsg("=========v_used_quota==========" + v_used_quota)
							logmsg("=========v_invoicing_quota==========" + v_invoicing_quota)
							logmsg("=========(v_used_quota <= v_invoicing_quota)==========" + (v_used_quota <= v_invoicing_quota))
							if (v_used_quota <= v_invoicing_quota) {
								// 4.2.4.1、根据月度额度记录表id重新查询已用额度，加上本提单所需额度，判断是否超支，是则进入[4.2.4.1]循环数组，清空占用额度记录，否则继续
								var check_again_sql = "SELECT INVOICING_QUOTA,USED_QUOTA FROM TRI_HAINAN_INVOICING_QUOTA WHERE ID = '"+ v_hainan_inv_id +"'";
								logmsg("=========check_again_sql==========" + check_again_sql);
								var check_again_list = $.queryService.jdbcTemplate.queryForList(check_again_sql);
								logmsg("=========check_again_list==========" + check_again_list);
								if (check_again_list.length > 0) {
									if ((parseFloat(check_again_list[0].USED_QUOTA)+v_check_loop_quota) <= parseFloat(check_again_list[0].INVOICING_QUOTA)) {
										for (var i = 0; i < bl_bs_list.length; i++) {
											if (!_isNullOrEmpty(tri_hainan_hw_middle_map[bl_bs_list[i].shipment_gid])) {
												// i、根据中间表map数据，更新运单上海南结算字段
												var update_bs_sql = "UPDATE SHIPMENT SET hainan_attribute1 = "+ splicingNullStrToSql(v_hn_ac_set) +","//'TIL(HN)',
												+"hainan_attribute2 = "+ splicingNullStrToSql(v_hn_budget_id) +","//'BOV99',
												+"hainan_attribute_number1 = "+ splicingNullStrToSql(tri_hainan_hw_middle_map[bl_bs_list[i].shipment_gid].v_cost_new) +","  //新费用
												+"hainan_attribute_number2 = "+ splicingNullStrToSql(tri_hainan_hw_middle_map[bl_bs_list[i].shipment_gid].v_cost_old) +","  //原费用
												+"hainan_attribute_number3 = "+ splicingNullStrToSql(v_hainan_inv_id) +","  //额度记录表id
												+"hainan_attribute_number4 = "+ splicingNullStrToSql(v_hn_erp_id) +","  //7665//海南天合ERPid
												+"hainan_attribute_number5 = "+ splicingNullStrToSql(tri_hainan_hw_middle_map[bl_bs_list[i].shipment_gid].v_cost_new_quota) +","  //占用额度
												+"hainan_attribute_number6 = "+ splicingNullStrToSql(tri_hainan_hw_middle_map[bl_bs_list[i].shipment_gid].v_exchange_rate_p) +","  //正向汇率
												+"hainan_attribute_number7 = "+ splicingNullStrToSql(tri_hainan_hw_middle_map[bl_bs_list[i].shipment_gid].v_exchange_rate_n) +","  //反向汇率
												+"hainan_attribute_number8 = "+ splicingNullStrToSql(tri_hainan_hw_middle_map[bl_bs_list[i].shipment_gid].v_addition_proportions) +" "  //加成比例
												+"WHERE SHIPMENT_GID = '"+ bl_bs_list[i].shipment_gid +"'";
												logmsg("=========update_bs_sql==========" + update_bs_sql)
												$.queryService.jdbcTemplate.update(update_bs_sql);
												// ii、插入占用额度表，用于取消调度，回调额度
												var insert_sql = "INSERT INTO tri_hainan_hw_quota (ID,SHIPMENT_GID,HAINAN_QUOTA_ID,USED_QUOTA,INSERT_DATE) (SELECT SEQ_HAINAN_HW_ID.NEXTVAL,'"+ bl_bs_list[i].shipment_gid +"',"+ splicingNullStrToSql(v_hainan_inv_id) +","+ tri_hainan_hw_middle_map[bl_bs_list[i].shipment_gid].v_cost_new_quota +",SYSDATE -1/3 FROM DUAL)"
												logmsg("=========insert_sql==========" + insert_sql)
												$.queryService.jdbcTemplate.update(insert_sql);
											}
										}
										// iii、刷新该海南账套额度记录表额度
										var update_sql = "UPDATE TRI_HAINAN_INVOICING_QUOTA SET USED_QUOTA = (SELECT NVL(SUM(USED_QUOTA),0) FROM tri_hainan_hw_quota WHERE HAINAN_QUOTA_ID = '"+ v_hainan_inv_id +"') WHERE ID = "+ splicingNullStrToSql(v_hainan_inv_id) +" ";
										logmsg("=========update_sql==========" + update_sql)
										$.queryService.jdbcTemplate.update(update_sql);
									}else {
										// 4.2.4.2、循环数组，清空占用额度记录
										var delete_sql = "DELETE FROM tri_hainan_hw_quota WHERE SHIPMENT_GID in ("+ bs_gid_str +")";
										logmsg("=========delete_sql==========" + delete_sql)
										$.queryService.jdbcTemplate.update(delete_sql);
										var update_bs_sql = "UPDATE SHIPMENT SET hainan_attribute1 = NULL,"
										+" hainan_attribute2 = NULL,"
										+" hainan_attribute_number1 = NULL,"
										+" hainan_attribute_number2 = NULL,"
										+" hainan_attribute_number3 = NULL,"
										+" hainan_attribute_number4 = NULL,"
										+" hainan_attribute_number5 = NULL,"
										+" hainan_attribute_number6 = NULL,"
										+" hainan_attribute_number7 = NULL,"
										+" hainan_attribute_number8 = NULL"
										+" WHERE SHIPMENT_GID in ("+ bs_gid_str +")"
										logmsg("=========update_bs_sql==========" + update_bs_sql)
										$.queryService.jdbcTemplate.update(update_bs_sql);
										// 刷新该海南账套额度记录表额度
										var update_sql = "UPDATE TRI_HAINAN_INVOICING_QUOTA SET USED_QUOTA = (SELECT NVL(SUM(USED_QUOTA),0) FROM tri_hainan_hw_quota WHERE HAINAN_QUOTA_ID = '"+ v_hainan_inv_id +"') WHERE ID = "+ splicingNullStrToSql(v_hainan_inv_id) +" ";
										logmsg("=========update_sql==========" + update_sql)
										$.queryService.jdbcTemplate.update(update_sql);
									}
								}else {
									// 循环数组，清空占用额度记录
									var delete_sql = "DELETE FROM tri_hainan_hw_quota WHERE SHIPMENT_GID in ("+ bs_gid_str +")";
									logmsg("=========delete_sql==========" + delete_sql)
									$.queryService.jdbcTemplate.update(delete_sql);
									var update_bs_sql = "UPDATE SHIPMENT SET hainan_attribute1 = NULL,"
									+" hainan_attribute2 = NULL,"
									+" hainan_attribute_number1 = NULL,"
									+" hainan_attribute_number2 = NULL,"
									+" hainan_attribute_number3 = NULL,"
									+" hainan_attribute_number4 = NULL,"
									+" hainan_attribute_number5 = NULL,"
									+" hainan_attribute_number6 = NULL,"
									+" hainan_attribute_number7 = NULL,"
									+" hainan_attribute_number8 = NULL"
									+" WHERE SHIPMENT_GID in ("+ bs_gid_str +")"
									logmsg("=========update_bs_sql==========" + update_bs_sql)
									$.queryService.jdbcTemplate.update(update_bs_sql);
									// 刷新该海南账套额度记录表额度
									var update_sql = "UPDATE TRI_HAINAN_INVOICING_QUOTA SET USED_QUOTA = (SELECT NVL(SUM(USED_QUOTA),0) FROM tri_hainan_hw_quota WHERE HAINAN_QUOTA_ID = '"+ v_hainan_inv_id +"') WHERE ID = "+ splicingNullStrToSql(v_hainan_inv_id) +" ";
									logmsg("=========update_sql==========" + update_sql)
									$.queryService.jdbcTemplate.update(update_sql);
								}
							}else {
								// 4.2.5、循环数组，清空占用额度记录
								var delete_sql = "DELETE FROM tri_hainan_hw_quota WHERE SHIPMENT_GID in ("+ bs_gid_str +")";
								logmsg("=========delete_sql==========" + delete_sql)
								$.queryService.jdbcTemplate.update(delete_sql);
								var update_bs_sql = "UPDATE SHIPMENT SET hainan_attribute1 = NULL,"
								+" hainan_attribute2 = NULL,"
								+" hainan_attribute_number1 = NULL,"
								+" hainan_attribute_number2 = NULL,"
								+" hainan_attribute_number3 = NULL,"
								+" hainan_attribute_number4 = NULL,"
								+" hainan_attribute_number5 = NULL,"
								+" hainan_attribute_number6 = NULL,"
								+" hainan_attribute_number7 = NULL,"
								+" hainan_attribute_number8 = NULL"
								+" WHERE SHIPMENT_GID in ("+ bs_gid_str +")"
								logmsg("=========update_bs_sql==========" + update_bs_sql)
								$.queryService.jdbcTemplate.update(update_bs_sql);
								// 刷新该海南账套额度记录表额度
								var update_sql = "UPDATE TRI_HAINAN_INVOICING_QUOTA SET USED_QUOTA = (SELECT NVL(SUM(USED_QUOTA),0) FROM tri_hainan_hw_quota WHERE HAINAN_QUOTA_ID = '"+ v_hainan_inv_id +"') WHERE ID = "+ splicingNullStrToSql(v_hainan_inv_id) +" ";
								logmsg("=========update_sql==========" + update_sql)
								$.queryService.jdbcTemplate.update(update_sql);
							}
						}
					}else {
						// 4.3、提单下没有被计入海南天合的运单，则检查本单是否符合，是则继续，否则结束
						// 计算总占用额度
						var return_map = sumHnCost($,bl_bs_list,addition_proportions,v_etd_date)
						// 4.3.1、查询所有海南天合结算公司基础数据及对应的erpid、预算号基础数据--按照优先级排序；
						// a、查询海南天合结算账套基础数据
						var hn_ac_set = $.queryService.select("basemodel").eq("query_type","HAINAN_AC_SET").orderBy("sou1","ASC").findAll();
						if (hn_ac_set.length <= 0) {
							logmsg('未维护基础数据-海南天合结算公司[HAINAN_AC_SET],请联系IT人员处理');
						}else {
							// b、循环海南天合结算账套基础数据，分别查询当月月度开票额度表记录(有则获取，无则新增)--记录月开票额度、已用额度、记录表id；
							for (var i = 0; i < hn_ac_set.length; i++) {
								// 有一条，则记录
								var hainan_invoicing_quota = $.queryService.select("hainan_invoicing_quota").eq("year_month",select_date).eq("attribute1",hn_ac_set[i].des).findAll();
								if (hainan_invoicing_quota.size() == 1) {
									hn_ac_set[i].put("invoicing_quota",parseFloat(hainan_invoicing_quota[0].invoicing_quota));
									hn_ac_set[i].put("used_quota",isNullOrEmpAdu(hainan_invoicing_quota[0].used_quota) ? 0 : parseFloat(hainan_invoicing_quota[0].used_quota));
									hn_ac_set[i].put("new_hainan_inv_id",hainan_invoicing_quota[0].id);
								}else if (hainan_invoicing_quota.size() <= 0) {
									// 无数据，则新增
									var hainan_basequery = $.queryService.select("basequery").eq("query_type","HAINAN_INVOICING_QUOTA").eq("sou1",hn_ac_set[i].des).findAll();
									logmsg("============hainan_basequery============"+hainan_basequery);
									if (hainan_basequery.size() > 0) {
										var hn_clear = hainan_basequery[0].sou1;  //海南天合结算公司
										var invoicing_quota = parseFloat(hainan_basequery[0].des);  //月额度
										var used_quota = 0; //已用额度

										var hainan_nextvalSql = "select SEQ_HAINAN_INV_ID.NEXTVAL nextval from dual"
										var hainan_nextvalList = $.getQueryService().getJdbcTemplate().queryForList(hainan_nextvalSql)
										var new_hainan_inv_id = hainan_nextvalList.get(0).get("nextval")
										var insert_hainan_quota_sql = "INSERT INTO TRI_HAINAN_INVOICING_QUOTA (ID, YEAR_MONTH, INVOICING_QUOTA, USED_QUOTA, ATTRIBUTE1, INSERT_DATE )VALUES( "+ new_hainan_inv_id +", '"+ select_date +"', "+ invoicing_quota +", "+ used_quota +",'"+ hn_clear +"', SYSDATE-1/3 )"
										logmsg("====insert_hainan_quota_sql====" + insert_hainan_quota_sql);
										$.queryService.jdbcTemplate.update(insert_hainan_quota_sql);
										hn_ac_set[i].put("invoicing_quota",invoicing_quota);
										hn_ac_set[i].put("used_quota",0);
										hn_ac_set[i].put("new_hainan_inv_id",new_hainan_inv_id);
									}else {
										// 未维护海南每月开票额度信息
									}
								}else {
									hainan_msg = "出错，[" + select_date + "]维护了多条海南天合的月度开票额度信息"
									logmsg("==================" + hainan_msg);
								}

								//需要修改的销售区域
								var hainan_settlement_heads = $.queryService.select("basequery").eq("query_type","SETTLEMENT_TO_HAINAN").eq("sou1",hn_ac_set[i].des).isNull("is_active").findAll();
								logmsg("============hainan_settlement_heads============"+hainan_settlement_heads)

								//需要修改的结算公司
								var hainan_clear_company_heads = $.queryService.select("basequery").eq("query_type","CLEAR_COMPANY_TO_HAINAN").eq("sou1",hn_ac_set[i].des).findAll();
								logmsg("============hainan_clear_company_heads============"+hainan_clear_company_heads)
								hn_ac_set[i].put("hainan_settlement_heads",hainan_settlement_heads);
								hn_ac_set[i].put("hainan_clear_company_heads",hainan_clear_company_heads);
							}
							// 4.3.2、循环海南天合结算账套基础数据，分别检查结算公司、销售区域是否符合，并计算合计费用是否超支，超支则下一个，不超支则计入本海南账套
							for (var i = 0; i < hn_ac_set.length; i++) {
								var v_hainan_inv_id = hn_ac_set[i].new_hainan_inv_id;
								var v_hn_ac_set = hn_ac_set[i].des;;
								var v_hn_budget_id = hn_ac_set[i].sou3;;
								var v_hn_erp_id = hn_ac_set[i].sou2;;
								logmsg("============v_hn_ac_set=========="+v_hn_ac_set)
								logmsg("============i=========="+i)
								// 4.3.2.1、检查原来是否超支，是则下一个，否则继续计算
								logmsg("============hn_ac_set[i].used_quota=========="+hn_ac_set[i].used_quota)
								logmsg("============hn_ac_set[i].invoicing_quota=========="+hn_ac_set[i].invoicing_quota)
								logmsg("============(hn_ac_set[i].used_quota >= hn_ac_set[i].invoicing_quota)=========="+(hn_ac_set[i].used_quota >= hn_ac_set[i].invoicing_quota))
								if (hn_ac_set[i].used_quota >= hn_ac_set[i].invoicing_quota) {
									continue;
								}else {
									// 4.3.2.2、未超支，检查本单运单是否符合条件，是则检查是否超支，否则下一个
									var hainan_settlement_heads = hn_ac_set[i].hainan_settlement_heads;
									var hainan_clear_company_heads = hn_ac_set[i].hainan_clear_company_heads;
									var is_settlement = false; //销售区域是否符合
									var is_clear_company = false;	//结算公司是否符合
									logmsg("============current_bs.attribute17=========="+current_bs.attribute17)
									if (!isNullOrEmpAdu(current_bs.attribute17)) {
										for (var h2 = 0; h2 < hainan_settlement_heads.length; h2++) {
											if (hainan_settlement_heads[h2].des.indexOf(current_bs.ATTRIBUTE17) >= 0) {
												is_settlement = true;
												//检查是否为需要修改的销售区域
												logmsg("============current_bs.attribute17============"+current_bs.attribute17)
												logmsg("============hainan_settlement_heads[h2].des============"+hainan_settlement_heads[h2].des)
												for (var h3 = 0; h3 < hainan_clear_company_heads.length; h3++) {
													//检查是否为需要修改的结算公司
													if (hainan_clear_company_heads[h3].des.indexOf(current_bs.ATTRIBUTE3) >= 0) {
														logmsg("============current_bs.ATTRIBUTE3============"+current_bs.ATTRIBUTE3)
														logmsg("============hainan_clear_company_heads[h3].des============"+hainan_clear_company_heads[h3].des)
														is_clear_company = true;
														break;
													}
												}
												break;
											}
										}
									}
									if (is_clear_company && is_settlement) {
										// 4.3.2.3、检查是否超支，是则下一个，否则计入本账套
										if ((return_map.v_check_loop_quota + hn_ac_set[i].used_quota) <= hn_ac_set[i].invoicing_quota) {
											// 4.3.2.4、未超支，则计入本海南账套
											var tri_hainan_hw_middle_map = return_map.tri_hainan_hw_middle_map;
											for (var h4 = 0; h4 < bl_bs_list.length; h4++) {
												if (!_isNullOrEmpty(tri_hainan_hw_middle_map[bl_bs_list[h4].shipment_gid])) {
													// i、根据中间表map数据，更新运单上海南结算字段
													var update_bs_sql = "UPDATE SHIPMENT SET hainan_attribute1 = "+ splicingNullStrToSql(v_hn_ac_set) +","//'TIL(HN)',
													+"hainan_attribute2 = "+ splicingNullStrToSql(v_hn_budget_id) +","//'BOV99',
													+"hainan_attribute_number1 = "+ splicingNullStrToSql(tri_hainan_hw_middle_map[bl_bs_list[h4].shipment_gid].v_cost_new) +","  //新费用
													+"hainan_attribute_number2 = "+ splicingNullStrToSql(tri_hainan_hw_middle_map[bl_bs_list[h4].shipment_gid].v_cost_old) +","  //原费用
													+"hainan_attribute_number3 = "+ splicingNullStrToSql(v_hainan_inv_id) +","  //额度记录表id
													+"hainan_attribute_number4 = "+ splicingNullStrToSql(v_hn_erp_id) +","  //7665//海南天合ERPid
													+"hainan_attribute_number5 = "+ splicingNullStrToSql(tri_hainan_hw_middle_map[bl_bs_list[h4].shipment_gid].v_cost_new_quota) +","  //占用额度
													+"hainan_attribute_number6 = "+ splicingNullStrToSql(tri_hainan_hw_middle_map[bl_bs_list[h4].shipment_gid].v_exchange_rate_p) +","  //正向汇率
													+"hainan_attribute_number7 = "+ splicingNullStrToSql(tri_hainan_hw_middle_map[bl_bs_list[h4].shipment_gid].v_exchange_rate_n) +","  //反向汇率
													+"hainan_attribute_number8 = "+ splicingNullStrToSql(tri_hainan_hw_middle_map[bl_bs_list[h4].shipment_gid].v_addition_proportions) +" "  //加成比例
													+"WHERE SHIPMENT_GID = '"+ bl_bs_list[h4].shipment_gid +"'";
													logmsg("=========update_bs_sql==========" + update_bs_sql)
													$.queryService.jdbcTemplate.update(update_bs_sql);
													// ii、插入占用额度表，用于取消调度，回调额度
													var insert_sql = "INSERT INTO tri_hainan_hw_quota (ID,SHIPMENT_GID,HAINAN_QUOTA_ID,USED_QUOTA,INSERT_DATE) (SELECT SEQ_HAINAN_HW_ID.NEXTVAL,'"+ bl_bs_list[h4].shipment_gid +"',"+ splicingNullStrToSql(v_hainan_inv_id) +","+ tri_hainan_hw_middle_map[bl_bs_list[h4].shipment_gid].v_cost_new_quota +",SYSDATE -1/3 FROM DUAL)"
													logmsg("=========insert_sql==========" + insert_sql)
													$.queryService.jdbcTemplate.update(insert_sql);
												}
											}
											// 4.3.2.5、刷新该海南账套额度记录表额度
											var update_sql = "UPDATE TRI_HAINAN_INVOICING_QUOTA SET USED_QUOTA = (SELECT NVL(SUM(USED_QUOTA),0) FROM tri_hainan_hw_quota WHERE HAINAN_QUOTA_ID = '"+ v_hainan_inv_id +"') WHERE ID = "+ splicingNullStrToSql(v_hainan_inv_id) +" ";
											logmsg("=========update_sql==========" + update_sql)
											$.queryService.jdbcTemplate.update(update_sql);
											break;
										}else {
											// 超支，循环进入下一个
											continue;
										}
									}else {
										// 当前运单不符合，当前海南结算账套，循环进入下一个
										continue;
									}
								}
							}
						}
					}
				}else {
					logmsg("==========无已确认运单-无ETD时间========="+shipment_xid)
				}
			}
	}

}

function splicingNullStrToSql(str) {
  if (scpStrIsNullOrEmpty(str)) {
    return " null";
  }else {
    return " '"+ str +"'";
  }
}
//判断数字是否未填
function scpStrIsNullOrEmpty(str) {
  if (str == null || str == 'null' || str == 0 || str == '' || str == '0' || str == undefined) {
    return true;
  }else {
    return false;
  }
}

//计算总占用额度
function sumHnCost($,bl_bs_list,addition_proportions,v_etd_date){
	var return_map = common.hashMap();
	var v_check_loop_quota = 0; //本提单占用累加额度初始化为0
	var tri_hainan_hw_middle_map = common.hashMap();	//中间记录map--代替插中间表-tri_hainan_hw_middle
	for (var i = 0; i < bl_bs_list.length; i++) {
		if (!_isNullOrEmpty(bl_bs_list[i].HAINAN_ATTRIBUTE_NUMBER3) && !_isNullOrEmpty(bl_bs_list[i].HAINAN_ATTRIBUTE_NUMBER5)) {
			// 4.2.3.1、循环到本单，已被计入海南天合，则直接累加占用额度
			// v_check_loop_quota = v_check_loop_quota + bl_bs_list[i].HAINAN_ATTRIBUTE_NUMBER5;
		}else {
			// 4.2.3.2、循环到本单，没有被计入海南天合，则按照加成比例和汇率计算占用额度并累加
			var v_clear_company = bl_bs_list[i].ATTRIBUTE3;  //本单结算公司
			var v_erp_id; //本单结算公司erpid
			var v_currency = bl_bs_list[i].T_ACTUAL_COST_CURRENCY_GID; //本单币种
			var v_cost_old = parseFloat(bl_bs_list[i].TOTAL_ACTUAL_COST); //本单费用
			var v_addition_proportions = 1; //加成比例
			var v_exchange_rate_p = null;  //正向汇率
			var v_exchange_rate_n = null;  //逆向汇率
			var v_cost_new = 0; //加成后新费用
			var v_cost_new_quota = 0; //占用额度

			v_clear_company = (v_clear_company == 'TCZ[N]') ? 'TCZ' : ((v_clear_company == 'TST[N]') ? 'TST' : v_clear_company);
			var erp_id_sql = "select id from TRI_ERP_ID where code = '"+ v_clear_company +"'";
			logmsg("=========erp_id_sql==========" + erp_id_sql)
			var erp_id_list = $.queryService.jdbcTemplate.queryForList(erp_id_sql);
			logmsg("=========erp_id_list==========" + erp_id_list)
			if (erp_id_list.length > 0) {
				v_erp_id = erp_id_list[0].id;
			}
			// a、获取加成比例
			v_addition_proportions = _isNullOrEmpty(addition_proportions[v_erp_id]) ? 1 : addition_proportions[v_erp_id];
			// b、获取汇率
			if (v_currency == 'CNY' || v_currency == 'RMB') {
				v_exchange_rate_p = 1;
				v_exchange_rate_n = 1;
			}else {
				// i、查询正向汇率-v_etd_date
				var v_exchange_rate_p_sql = "SELECT EXCHANGE_RATE FROM (SELECT T.CURRENCY_EXCHANGE_RATE_ID, T.EFFECTIVE_DATE, T.EXCHANGE_RATE FROM CURRENCY_EXCHANGE_RATE T WHERE TO_CURRENCY_GID = 'CNY' AND FROM_CURRENCY_GID = '"+ v_currency +"' AND EXCHANGE_RATE_GID = 'TRINA_DEFAULT' AND";
				if (!_isNullOrEmpty(v_etd_date)) {
					v_exchange_rate_p_sql = v_exchange_rate_p_sql + " to_date('"+ v_etd_date.toString().split('.')[0] +"','yyyy-mm-dd hh24:mi:ss')";
				}else {
					v_exchange_rate_p_sql = v_exchange_rate_p_sql + " sysdate";
				}
				v_exchange_rate_p_sql = v_exchange_rate_p_sql + " >= EFFECTIVE_DATE ORDER BY EFFECTIVE_DATE DESC) WHERE ROWNUM = 1"
				logmsg("=========v_exchange_rate_p_sql==========" + v_exchange_rate_p_sql)
				var v_exchange_rate_p_list = $.queryService.jdbcTemplate.queryForList(v_exchange_rate_p_sql);
				logmsg("=========v_exchange_rate_p_list==========" + v_exchange_rate_p_list)
				if (v_exchange_rate_p_list.length > 0) {
					v_exchange_rate_p = v_exchange_rate_p_list[0].EXCHANGE_RATE;
				}else {
					// ii、查询逆向汇率
					var v_exchange_rate_n_sql = "SELECT EXCHANGE_RATE FROM (SELECT T.CURRENCY_EXCHANGE_RATE_ID, T.EFFECTIVE_DATE, T.EXCHANGE_RATE FROM CURRENCY_EXCHANGE_RATE T WHERE TO_CURRENCY_GID = '"+ v_currency +"' AND FROM_CURRENCY_GID = 'CNY' AND EXCHANGE_RATE_GID = 'TRINA_DEFAULT' AND"
					if (!_isNullOrEmpty(v_etd_date)) {
						v_exchange_rate_n_sql = v_exchange_rate_n_sql + " to_date('"+ v_etd_date.toString().split('.')[0] +"','yyyy-mm-dd hh24:mi:ss')";
					}else {
						v_exchange_rate_n_sql = v_exchange_rate_n_sql + " sysdate";
					}
					v_exchange_rate_n_sql = v_exchange_rate_n_sql + " >= EFFECTIVE_DATE ORDER BY EFFECTIVE_DATE DESC) WHERE ROWNUM = 1"
					logmsg("=========v_exchange_rate_n_sql==========" + v_exchange_rate_n_sql)
					var v_exchange_rate_n_list = $.queryService.jdbcTemplate.queryForList(v_exchange_rate_n_sql);
					logmsg("=========v_exchange_rate_n_list==========" + v_exchange_rate_n_list)
					if (v_exchange_rate_n_list.length > 0) {
						v_exchange_rate_n = v_exchange_rate_n_list[0].EXCHANGE_RATE;
					}
				}
			}
			// c、计算费用
			if (v_exchange_rate_p || v_exchange_rate_n) {
				if (v_exchange_rate_p) {
					v_cost_new = v_cost_old*v_addition_proportions;
					v_cost_new_quota = v_cost_new*v_exchange_rate_p;
				}else if (v_exchange_rate_n) {
					v_cost_new = v_cost_old*v_addition_proportions;
					v_cost_new_quota = v_cost_new/v_exchange_rate_n;
				}
				// d、累加本提单所需额度、已用额度
				v_check_loop_quota = v_check_loop_quota + v_cost_new_quota;
				// e、将提单号、运单号、加成比例、正反汇率、占用额度、月度额度记录表id、原金额、加成后金额存入中间表
				var map = common.hashMap();
				map.put("v_addition_proportions",v_addition_proportions);
				map.put("v_exchange_rate_p",v_exchange_rate_p);
				map.put("v_exchange_rate_n",v_exchange_rate_n);
				map.put("v_cost_new_quota",v_cost_new_quota);
				// map.put("v_hainan_inv_id",v_hainan_inv_id);
				map.put("v_cost_old",v_cost_old);
				map.put("v_cost_new",v_cost_new);
				tri_hainan_hw_middle_map[bl_bs_list[i].shipment_gid] = map;
			}
		}
	}
	return_map.put("v_check_loop_quota",v_check_loop_quota);
	return_map.put("tri_hainan_hw_middle_map",tri_hainan_hw_middle_map);
	return return_map;
}

function isNullOrEmpAdu(data) {
  if (data == null || data == undefined || data == '') {
    return true;
  }else {
    return false;
  }
}
